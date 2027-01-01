// The fights of the big missions (src/game/mission_fights.js): a fight in groups, guards who can be taken from behind, a stone that
// draws one off, a stage with two ways.  Without a browser: the game's own mission runner, world systems, way finder and eyes on a
// made field with a wall, a house and a river; the men walk by the game's own steps, the player's blows are made here.
//   node preview/test_mission_fights.mjs      PROVE=0 without the last part (each repair taken out: its check must fail)      SAY=1 the log
import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
import { code, worldOf, madeTile } from './doc21_world.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), DT = 1 / 20, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
globalThis.innerWidth = 1280; globalThis.innerHeight = 720; const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'fights_')), entry = path.join(dir, 'e.js'), out = path.join(dir, 'o.mjs');
fs.writeFileSync(entry, `export { Bus, MissionRunner, menNow } from ${JSON.stringify(path.join(HERE, 'src/game/mission.js'))}; export { Twists } from ${JSON.stringify(path.join(HERE, 'src/game/mission_twists.js'))}; export { RQ } from ${JSON.stringify(path.join(HERE, 'src/render/quality.js'))}; export { atOnce } from ${JSON.stringify(path.join(HERE, 'src/game/mission_fights.js'))};`);
// (the runner in a bundle of its own; cut: [file, now, then], a repair taken out of it for the proof at the end)
const runner = async (cut) => { const to = out.replace('o.mjs', `o${runner.n = (runner.n || 0) + 1}.mjs`); const plugin = { name: 'cut', setup(b) { if (cut) b.onLoad({ filter: /mission\.js$/ }, (a) => { const t = fs.readFileSync(a.path, 'utf8'); if (!a.path.endsWith('/' + cut[0])) return null; if (t.split(cut[1]).length !== 2) throw new Error('not there once: ' + cut[1]); return { contents: t.replace(cut[1], () => cut[2]), loader: 'js' }; }); } };
  await build({ entryPoints: [entry], outfile: to, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', plugins: [plugin], nodePaths: [path.join(HERE, 'node_modules')], alias: { three: path.join(HERE, 'node_modules/three') }, loader: { '.txt': 'text', '.glsl': 'text' } }); return import(pathToFileURL(to)); };
let { Bus, MissionRunner, Twists, atOnce, menNow } = await runner(); process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));

// ---- the field: 1 km of grass, a house in the west, a long wall in the north, a river in the east (metres from the south-west corner)
const PLACES = { loc_yard: [500, 500], loc_west: [440, 500], loc_north: [500, 570], loc_south: [505, 435], loc_far: [500, 850], loc_river: [598, 500], loc_door: [500, 520], loc_out: [380, 380] };
function field(M, def, opt = {}) {
  const T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), bank = (x) => (x > 580 && x < 620 ? -3 : 2);
  const tile = madeTile(M, 8, 9, (x) => bank(x), opt.open ? [] : [[455, 500, 8, 14, 0, 7], [500, 545, 60, 1, 0, 5]]); Object.assign(tile.tile, { id: 't_08_09', grid_n: 101, grid_m: 10 }); const w = worldOf(M, [tile]);
  w.origin = { x: 8, y: 9 }; for (const e of w.tiles.values()) w.placeTile(e);
  const near = M.main.near({ world: w, land: null }), camera = new T.PerspectiveCamera(60, 16 / 9, 0.1, 2000), bus = new Bus(), flags = new Map(), km = (id) => { const p = PLACES[id]; return p ? { x: 8 + p[0] / 1000, y: 9 + p[1] / 1000 } : null; };
  const g = Object.create(M.Game.prototype), words = [], noises = [], stones = [];
  const hud = { lang: 'en', toast: (t) => words.push(t), note: null, blips: new Map(), setObjective() {}, setObjectiveNote(t) { this.note = t; }, setBlip(k, b) { this.blips.set(k, b); }, clearBlip(k) { this.blips.delete(k); }, prompt() {}, name: (x) => x || '', showHint() {}, showTimer() {}, hideTimer() {}, showSubtitle() {}, showWarning() {} };
  const heroControls = { moves: { crouch: false, noise: 0 }, carry: { noises, things: stones, held: null, add: (kind, pos) => { stones.push({ kind, pos }); } }, freeSpot: (p) => p, state: null, mount: { riding: false, driving: false }, melee: { spars: new Map() } };
  Object.assign(g, { world: w, origin0: { x: 8, y: 9 }, root: new T.Group(), npcs: new Map(), props: new Map(), slots: new Map(), tags: new Map(), locCache: new Map(), moved: new Map(), locs: new Map(Object.keys(PLACES).map((id) => [id, { id }])), bus, hud, manifest: { tiles: [], characters: [], start: { x_km: 8.5, y_km: 9.5 } }, params: new Map(), nextId: 1, leavers: { seen: (n) => g.sys.ways.seen(n.pos), away() {} },
    state: { pos: V(), yaw: 0, camYaw: 0, speed: 0 }, c: { freeSpot: near.freeSpot, wallAhead: near.wallAhead, treeAt: () => null, camera, animate() {}, heroControls, hero: { c: { id: 'x' } } }, camera, progress: { chapter: 1, dharma: 0, standing: {}, skill: {}, xp: 0, level: 1 }, flags: { get: (k) => flags.get(k), set: (k, v) => flags.set(k, v) }, rawLocation: km, loadBody(n) { n.loaded = true; n.rig = {}; }, settled: { put() {} }, cine: null, castNear: null });
  heroControls.state = g.state; g.ground = (v) => w.heightAt(v.clone().setY(50), false); g.location = km; g.locF0 = (id) => { const p = km(id); return p ? g.onGround(g.kmToF0(p)) : null; }; g.poiOf = () => null; g.triggers = {}; g.headOf = (n) => n.pos.clone().setY(n.pos.y + 1.6);
  const nothing = () => {}, hub = { bus, flags: g.flags, hud, log: nothing, lookup: () => null, progress: g.progress, clock: { hour: 9, day: 1, setHour: nothing }, inventory: { count: () => 0, give: nothing, take: nothing, nishka: () => 0, addNishka: nothing },
    world: { heroId: 'p_sainik', playerPosition: () => g.f0ToKm(g.heroF0()), resolveLocation: km, position: () => null, spawnProp: nothing, despawn: nothing }, npcs: { spawn: (r) => g.spawnNpc(r), setTask: (id, t, a) => { const n = g.npcs.get(id); if (n) { n.task = t; n.taskArgs = a; } }, position: (id) => { const n = g.npcs.get(id); return n ? g.f0ToKm(n.pos) : null; }, isDead: (id) => !!(g.npcs.get(id) || {}).dead, isDown: (id) => !!(g.npcs.get(id) || {}).down, wasHurtByPlayer: () => false, exists: (id) => g.npcs.has(id), despawn: (id) => g.despawnNpc(id) } };
  g.hub = hub; g.sys = new M.MissionWorld(g); const s = g.sys; s.roster = new Map(); g.places = null; g.runner = new MissionRunner(hub, { [def.id]: def }); g.army = { twists: new Twists(g) }; s.hurtHero = () => {};
  bus.on('ObjectiveStarted', (e) => s.onObjective(e)); g.stealths = new Map();
  { const on = bus.on.bind(bus), L = String(M.Game.prototype.listen), i = L.indexOf('"StealthStarted"'), j = L.indexOf('"TalkedTo"', i); if (i < 0 || j < 0) throw new Error('game.js listen() has changed'); const part = L.slice(L.lastIndexOf('b.on(', i), L.lastIndexOf('b.on(', j)); new Function('b', part.replaceAll('this.', 'g.').replace(/^/, 'const g = arguments[1]; '))({ on }, g); }
  const F = { M, g, s, V, words, hud, flags, bus, T, noises, stones, hc: heroControls, downs: [], born: [] }; bus.on('NpcDown', (e) => F.downs.push(e));
  // the camera stands behind him and looks where he looks
  F.look = () => { const p = g.state.pos, y = g.state.camYaw; camera.position.set(p.x - Math.sin(y) * 4, p.y + 2.4, p.z - Math.cos(y) * 4); camera.lookAt(p.x + Math.sin(y) * 10, p.y + 1, p.z + Math.cos(y) * 10); camera.updateMatrixWorld(true); camera.updateProjectionMatrix(); };
  F.at = (id, dx = 0, dy = 0) => { const p = PLACES[id], q = g.onGround(g.kmToF0({ x: 8 + (p[0] + dx) / 1000, y: 9 + (p[1] + dy) / 1000 })); g.state.pos.copy(g.sceneOf(q)); F.look(); };
  F.men = () => [...g.npcs.values()].filter((n) => !n.gone && !n.down && !n.dead); F.goal = (id) => g.runner.tracker.active.find((o) => o.def.id === id); F.fight = (id) => s.fights && s.fights.on.get(id);
  const spawn = g.spawnNpc.bind(g); g.spawnNpc = (r) => { const id = spawn(r), n = g.npcs.get(id); F.fresh = n; return id; };
  F.step = (secs, each) => { for (let t = 0; t < secs - 1e-9; t += DT) {
    const was = new Set(g.npcs.keys()); g.root.updateMatrixWorld(true); g.runner.tick(DT); s.ways.tick(DT); s.foesCome.update(DT); if (s.fights) s.fights.update(DT); g.army.twists.tick(DT);
    const hero = g.heroF0(); for (const n of [...g.npcs.values()]) { n.speed = 0; if (!s.npcTask(n, hero, DT) && n.scan && !n.faceTarget) { n.scan.left -= DT; if (n.scan.left <= 0) { n.scan.k++; n.scan.left = n.scan.every; } n.yaw = g.scanYaw(n); } if (n.faceTarget) n.yaw = Math.atan2(n.faceTarget.x - n.pos.x, n.faceTarget.z - n.pos.z); else if (n.speed > 0.05 && n.walkDir) n.yaw = Math.atan2(n.walkDir.x, n.walkDir.z); }
    g.updateStealth(DT);
    for (const id of g.npcs.keys()) if (!was.has(id)) { const n = g.npcs.get(id); F.born.push({ id, m: dist(n.pos, hero), seen: s.ways.seen(n.pos) && s.ways.clear(hero, n.pos, 0.1, true), wet: s.ways.inWater(n.pos), alone: ![...g.npcs.values()].some((k) => k !== n && !k.gone && dist(k.pos, n.pos) < 0.9), at: n.pos.clone(), t: F.time || 0 }); }
    F.time = (F.time || 0) + DT; if (each && each(F) === false) return false; } return true; };
  // the middling player: he turns to who is near and strikes; a man falls after three blows
  F.player = (blow = 40, every = 0.8) => { let t = 0; return () => { const hero = g.heroF0(), n = F.men().filter((k) => s.isFoe(k) && !k.unaware).sort((a, b) => dist(a.pos, hero) - dist(b.pos, hero))[0]; if (n) { g.state.camYaw += Math.max(-0.12, Math.min(0.12, Math.atan2(Math.sin(Math.atan2(n.pos.x - hero.x, n.pos.z - hero.z) - g.state.camYaw), Math.cos(Math.atan2(n.pos.x - hero.x, n.pos.z - hero.z) - g.state.camYaw)))); F.look(); if ((t -= DT) <= 0 && dist(n.pos, hero) < 2.6) { t = every; s.damage(n, blow, true); } } }; };
  F.start = (at = 'loc_yard', dx, dy) => { F.at(at, dx, dy); g.runner.start(def.id); g.runner.tick(DT); };
  F.over = (id) => g.runner.ctx.doneObjectives.has(id) || (g.runner.lastCtx && g.runner.lastCtx.doneObjectives.has(id));
  return F;
}
const mission = (objectives, extra = {}, on_enter = []) => ({ id: 'm', title: { en: 'x', hi: 'x' }, heroes: ['p_sainik'], start_stage: 'one', stages: [{ id: 'one', on_enter, objectives, next: 'two', ...extra }, { id: 'two', objectives: [{ id: 'stay', type: 'go_to', hud: { en: 'x', hi: 'x' }, location: 'loc_out', radius_m: 2 }], next: 'pass' }], medals: [] });
const hud = { en: 'x', hi: 'x' }, waves = (params, extra = {}) => ({ id: 'brawl', type: 'defeat', hud, target: 'obj_grooms', params, ...extra });
const MEN = (n, loc, npc = 'npc_x_groom', id = 'grooms') => Array.from({ length: n }, (_, i) => ({ do: 'spawn_npc', id: `${id}_${i + 1}`, npc, model: 'groom', location: loc, task: 'fight_player' }));

let failed = 0, only = null, bad = []; const ok = (what, good, extra) => { if (!good) { failed++; bad.push(what); } if (!only || !good || process.env.SAY) console.log(`${good ? 'ok  ' : 'FAIL'} ${what}${extra !== undefined ? ' ' + JSON.stringify(extra) : ''}`); return good; };
const guard = (what, f) => { try { f(); } catch (e) { ok(`${what}: ${e.message}`, false, String(e.stack).split('\n').slice(1, 4).map((x) => x.trim())); } };

function all(M) {
  guard('the fallen of a stage before', () => { for (const [off, want] of [[true, 0], [false, 1]]) { const m = mission([waves({ groups: [{ count: 2, from: 'loc_door' }, { count: 2, from: 'loc_west', after_felled: 1 }] })], {}, MEN(2, 'loc_door')); if (off) m.stages[1].on_enter = [{ do: 'despawn', id: 'obj_grooms' }];
      const F = field(M, m), hit = F.player(); F.start(); F.step(120, () => { hit(); return !F.over('brawl'); }); F.step(0.5); const left = [...F.g.npcs.values()].filter((n) => !n.gone && n.localId === 'obj_grooms' && (n.down || n.dead)).length;
      ok(off ? 'the next stage takes the people of the fight away: its fallen are gone too' : 'it does not: they lie there', off ? left === 0 : left >= want, left); } });
  // ---------------------------------------------------------------- 3 are there, 4 come when two are down, 3 more after some seconds
  guard('groups', () => {
    const F = field(M, mission([waves({ groups: [{ count: 3, from: 'loc_door' }, { count: 4, from: 'loc_west', after_felled: 2 }, { count: 3, from: 'loc_south', after_s: 15 }] })], {}, MEN(3, 'loc_door'))), g = F.g; F.start();
    const o = F.goal('brawl'); ok('ten men in three groups: the goal counts all of them, though no count is written', o.count() === 10, o.count());
    ok('the three of the file are the first group, nobody is made beside them', F.men().length === 3 && !F.born.length, F.men().map((n) => n.id));
    F.step(4); ok('nobody more comes before two are down', F.men().length === 3 && /3 left, 7 more coming/.test(F.hud.note || ''), F.hud.note);
    const P = F.player(); let most = 0, close = 9; const t = { two: null, came: null }; F.step(120, () => { P(); const U = F.men(); most = Math.max(most, U.length); for (const a of U) for (const b of U) if (a !== b && a.speed < 0.1 && b.speed < 0.1) close = Math.min(close, dist(a.pos, b.pos)); if (t.two === null && o.n >= 2) t.two = F.time; if (t.came === null && F.born.length) t.came = F.time; if (g.runner.ctx.stageId !== 'one') return false; });
    ok('the second group comes as the second man falls', t.came !== null && t.came - t.two < 1.5 && t.came >= t.two, t);
    ok('ten men went down, each once, and the stage is over', F.over('brawl') && F.downs.length === 10 && new Set(F.downs.map((d) => d.entityId)).size === 10, F.downs.length);
    ok('who came was made out of his sight, on dry ground, 16 m off at least, nobody inside another', F.born.length === 7 && F.born.every((b) => !b.seen && !b.wet && b.m > 16 && b.alone), F.born.map((b) => [Math.round(b.m), b.seen, b.wet, b.alone]));
    const west = F.born.slice(0, 4), P0 = PLACES.loc_west; ok('the second group came from the west, where its place is', west.every((b) => b.at.x < 490), west.map((b) => [Math.round(b.at.x), Math.round(-b.at.z)]));
    ok('he is told how many come and from where', F.words.filter((w) => /^\d more! From (in front|your left|your right|behind you)!$/.test(w)).length === 2, F.words); void P0; void close;
  });
  // ---------------------------------------------------------------- the clock: so many seconds after the group before it
  guard('after_s', () => {
    const F = field(M, mission([waves({ groups: [{ count: 2 }, { count: 2, after_s: 12, from: 'loc_west' }] })], {}, MEN(2, 'loc_door'))); F.start(); let at = null; F.step(20, () => { if (F.born.length && at === null) at = F.time; }); ok('two more 12 s after the first, though nobody is down', at > 11.5 && at < 14 && F.men().length === 4, at);
    const G = field(M, mission([waves({ groups: [{ count: 2 }, { count: 2, after_s: 90, from: 'loc_west' }] })], {}, MEN(2, 'loc_door'))); G.start(); const P = G.player(100, 0.4); let down = null, came = null; G.step(40, () => { P(); if (down === null && G.downs.length === 2) down = G.time; if (came === null && G.born.length) came = G.time; }); ok('all who came are down: the next do not wait for their 90 s, he gets a breath', came - down > 2 && came - down < 5, [down, came]);
  });
  // ---------------------------------------------------------------- nobody there from the file: the game brings them all
  guard('none in the file', () => {
    const F = field(M, mission([waves({ groups: [{ count: 3, from: 'loc_west' }, { count: 3, from: 'loc_north', after_felled: 2 }] }, { target: 'npc_x_groom', count: 6 })])); F.start(); F.step(3); ok('a group the file has not put there comes from its place', F.men().length === 3 && F.born.every((b) => !b.seen && !b.wet && b.at.x < 492), F.born.map((b) => [Math.round(b.at.x), Math.round(-b.at.z), b.seen]));
    const P = F.player(); F.step(90, () => { P(); return !F.over('brawl'); }); ok('and all six can be felled, each once', F.over('brawl') && F.downs.length === 6 && new Set(F.downs.map((d) => d.entityId)).size === 6, F.downs.length);
  });
  guard('fewer on Hard', () => { const D = { id: 'w', type: 'defeat', count: 11, hud: { en: 'Hold (11)', hi: 'रोकिए (11)' }, params: { hard_men: 6, groups: [{ count: 4, from: 'loc_a' }, { count: 4, from: 'loc_b', after_felled: 1 }, { count: 2, from: 'loc_c', after_felled: 5 }, { count: 1, from: 'loc_a', after_felled: 7 }] } };
    const H = menNow(D, true), g = H.params.groups; let up = 0; const sound = g.every((q) => { const k = !(q.after_felled > up); up += q.count; return k; });
    ok('hard_men: on Hard so many in all, from every side, and no group waits for ever', H.count === 6 && up === 6 && new Set(g.map((q) => q.from)).size === 3 && sound, g); ok('hard_men: the goal\'s words say the new number', H.hud.en === 'Hold (6)' && H.hud.hi === 'रोकिए (6)', H.hud);
    ok('hard_men: on Normal and Easy the goal is the file\'s own', menNow(D, false) === D && D.count === 11 && D.params.groups[0].count === 4); const was = globalThis.document; globalThis.document = { ...(was || {}), body: { dataset: { difficulty: 'maharathi' } } };
    try { const F = field(M, mission([waves({ hard_men: 3, groups: [{ count: 3, from: 'loc_door' }, { count: 4, from: 'loc_west', after_felled: 2 }] })], {}, MEN(1, 'loc_door'))); F.start(); ok('hard_men: the goal that runs asks for so many', F.goal('brawl').count() === 3, F.goal('brawl').count()); } finally { globalThis.document = was; } });
  guard('open plain', () => { const F = field(M, mission([waves({ groups: [{ count: 2 }, { count: 4, from: 'loc_north', after_s: 5 }] })], {}, MEN(2, 'loc_door')), { open: true }); F.start(); F.g.state.camYaw = Math.PI; F.look(); F.step(9); ok('on an open plain nobody appears before his eyes', F.born.length === 4 && F.born.every((b) => !b.seen), F.born.map((b) => [Math.round(b.m), b.seen])); });
  guard('big', () => { const F = field(M, mission([waves({ groups: [{ count: 12, from: 'loc_west' }, { count: 6, from: 'loc_south', after_s: 2 }] })])); F.start(); let most = 0; const P = F.player(100, 0.5); F.step(140, () => { P(); most = Math.max(most, F.men().length); return !F.over('brawl'); }); ok(`eighteen men: never more than ${atOnce()} stand at once, all of them come in the end`, most <= atOnce() && F.over('brawl') && F.downs.length === 18, { most, downs: F.downs.length }); });
  // ---------------------------------------------------------------- it never waits for somebody who cannot come
  guard('lost men', () => {
    const F = field(M, mission([waves({ groups: [{ count: 3 }, { count: 2, after_felled: 3, from: 'loc_west' }] })], {}, MEN(3, 'loc_door'))), g = F.g; F.start(); F.step(1); const [a, b, c] = F.men(); g.despawnNpc(a.id); b.dead = true; F.step(2); ok('one taken away and one who died by another hand count', F.downs.length === 2, F.downs.length);
    c.pos.copy(g.onGround(g.kmToF0({ x: 8.6, y: 9.5 }))); const keep = c.pos.clone(); let moved = null; F.step(12, () => { if (moved === null && dist(c.pos, keep) > 12) moved = F.time; if (moved === null) c.pos.copy(keep); }); ok('one who fell into the river comes from somewhere else, on dry ground', moved !== null && !F.s.ways.inWater(c.pos), moved);
    const P = F.player(); F.step(60, () => { P(); return !F.over('brawl'); }); ok('and the fight goes on to its end', F.over('brawl'), F.downs.length);
  });
  guard('stuck man', () => {
    const F = field(M, mission([waves({ groups: [{ count: 1 }] })], {}, MEN(1, 'loc_north'))), g = F.g; F.start(); F.step(0.5); const n = F.men()[0], spot = n.pos.clone(); let t = null; const set = { n: F.s.fights.log.length, k: 0 }; F.step(80, () => { if (t === null && F.downs.length) t = F.time; if (F.s.fights.log.length !== set.n) { set.n = F.s.fights.log.length; if (dist(n.pos, spot) > 5) set.k++; spot.copy(n.pos); } n.pos.copy(spot); return t === null; }); void g; ok('one who never gets nearer is set down anew twice, then he has run and counts', t !== null && t < 75 && F.over('brawl'), { t, moved: set.k });
  });
  guard('no unseen place', () => {
    const F = field(M, mission([waves({ groups: [{ count: 3, from: 'loc_door' }] })], {}, MEN(1, 'loc_door'))); F.s.fights.gate = () => null; F.start('loc_yard', 0, 8); F.step(8); ok('no unseen place for the rest of a group: after some seconds they come from the place it is named for', F.men().length === 3 && F.born.every((b) => b.t < 6 && b.alone), F.born.map((b) => [b.t, b.m, b.alone]));
  });
  guard('behind a wall', () => {
    const F = field(M, mission([waves({ groups: [{ count: 1 }] })], {}, MEN(1, 'loc_north'))), g = F.g; F.start(); F.step(0.5); const n = F.men()[0]; let blocked = true, moved = null; F.s.ways.trunk = () => blocked; const spot = g.heroF0().clone(); spot.x += 9; g.onGround(spot);
    F.step(40, () => { if (moved === null && dist(n.pos, spot) > 5 && F.time > 1) { moved = F.time; blocked = false; } if (moved === null) n.pos.copy(spot); return moved === null; }); ok('one who stands near him behind a wall of the place comes from somewhere else', moved !== null && moved > 6 && moved < 25, moved);
  });
  guard('retry', () => {
    const F = field(M, mission([waves({ groups: [{ count: 2 }, { count: 3, from: 'loc_west', after_felled: 1 }] })], { checkpoint: true }, MEN(2, 'loc_door'))), g = F.g; F.start(); const P = F.player(); F.step(14, () => { P(); return F.born.length < 3; }); F.step(1); g.runner.failMission('x', 'x'); g.runner.retry(); F.step(1); ok('after a Retry the first group stands there and nobody of the others', F.men().length === 2 && F.fight('brawl') && F.fight('brawl').groups[1].came === null, F.men().map((n) => n.id));
  });
  guard('no killing', () => { const F = field(M, mission([waves({ groups: [{ count: 2 }], non_lethal: true })], {}, MEN(2, 'loc_door'))); F.start(); F.step(0.5); for (const n of F.men()) F.s.damage(n, 500, true, true); ok('non_lethal holds for them', F.downs.length === 2 && F.downs.every((d) => !d.killed), F.downs.map((d) => d.killed)); });

  // ---------------------------------------------------------------- unseen: from behind, one by one
  const Q = (p = {}, e = {}) => waves({ quiet: true, alarm_flag: 'm.alarm', ...p }, { id: 'silent', target: 'obj_watch', ...e }), W2 = [...MEN(1, 'loc_door', 'npc_x_guard', 'watch_a'), ...MEN(1, 'loc_west', 'npc_x_guard', 'watch_b')].map((a, i) => ({ ...a, id: 'watch_' + (i + 1), location: i ? 'loc_west' : 'loc_door' }));
  guard('quiet', () => {
    const F = field(M, mission([Q({}, { count: 2 })], {}, W2)), g = F.g; F.start('loc_south'); F.hc.moves.crouch = true; F.step(1); const L = F.men(); ok('two guards stand there and do not fight', L.length === 2 && L.every((n) => n.task === 'stand_guard' && n.scan) && g.stealthWatchers().size === 2, L.map((n) => n.task));
    ok('"Not seen" and how many are left stand beside the goal', F.hud.note === 'Not seen · 2 left', F.hud.note); const back = (n) => { const h = g.heroF0(), to = Math.atan2(h.x - n.pos.x, h.z - n.pos.z); return Math.abs(Math.atan2(Math.sin(to - n.yaw), Math.cos(to - n.yaw))); }; ok('they look away from where he comes', L.every((n) => back(n) > 1.3), L.map((n) => +back(n).toFixed(1)));
    F.s.damage(L[0], 9999, true); F.step(1); ok('the first is taken from behind: nobody cries out, one left', !F.flags.get('m.alarm') && F.hud.note === 'Not seen · 1 left' && L[1].task === 'stand_guard', F.hud.note); F.s.damage(L[1], 9999, true); F.step(1); ok('with the second the goal is done, no alarm', F.over('silent') && !F.flags.get('m.alarm') && !g.stealths.size);
  });
  guard('alarm', () => {
    const F = field(M, mission([Q({}, { count: 2 })], {}, W2)), g = F.g; F.start('loc_door', 0, 7); F.step(0.5); const n = F.men()[0]; n.scan = null; n.yaw = Math.atan2(g.heroF0().x - n.pos.x, g.heroF0().z - n.pos.z); let t = null; F.step(8, () => { if (t === null && F.flags.get('m.alarm')) t = F.time; if (t === null) n.yaw = Math.atan2(g.heroF0().x - n.pos.x, g.heroF0().z - n.pos.z); }); ok('one who looks at him for two seconds cries out: the flag, and both fight', t > 1.5 && t < 4 && F.men().every((k) => k.task === 'fight_player'), { t, tasks: F.men().map((k) => k.task) });
    ok('the goal goes on as a fight, he is told', F.goal('silent').state === 'active' && F.hud.note === 'You were seen · 2 left' && F.words.some((w) => /They see you/.test(w)), F.hud.note); const P = F.player(); F.step(40, () => { P(); return !F.over('silent'); }); ok('and can be won', F.over('silent'));
  });
  guard('struck', () => { const F = field(M, mission([Q({}, { count: 2 })], {}, W2)); F.start('loc_south'); F.step(0.5); F.s.damage(F.men()[0], 20, true); F.step(0.3); const soon = !!F.flags.get('m.alarm'); F.step(0.7); ok('one who is struck and still stands cries out after a moment', !soon && F.flags.get('m.alarm') === true); });
  guard('crouch', () => { const F = field(M, mission([Q({}, { count: 1 })], {}, W2.slice(0, 1))); F.start('loc_door', 0, 12); let t = null; F.hc.moves.crouch = false; F.step(0.2); F.at('loc_door', 0, -30); F.step(30); ok('thirty metres behind him nobody sees him for half a minute', !F.flags.get('m.alarm')); void t; });
  guard('quiet groups', () => { const F = field(M, mission([Q({ groups: [{ count: 2, from: 'loc_door' }, { count: 2, from: 'loc_west', after_felled: 2 }] })], {}, [])); F.start('loc_south'); F.step(0.5); const L = F.men(); ok('guards the file has not put there stand at the place', L.length === 2 && L.every((n) => n.task === 'stand_guard' && dist(n.pos, F.g.locF0('loc_door')) < 9), L.map((n) => Math.round(dist(n.pos, F.g.locF0('loc_door'))))); for (const n of L) F.s.damage(n, 9999, true); F.step(8); ok('the two after them come, still no alarm', F.men().length === 2 && F.men().every((n) => n.task === 'fight_player') && !F.flags.get('m.alarm'), F.men().length); });

  // ---------------------------------------------------------------- two ways: unseen, or the fight
  const two = () => mission([Q({ way: 'a' }, { count: 2, target: 'obj_grooms' }), waves({ way: 'b', groups: [{ count: 2 }, { count: 3, from: 'loc_west', after_felled: 1 }] })], { complete_when: 'any' }, [...MEN(1, 'loc_door'), ...MEN(1, 'loc_north')].map((a, i) => ({ ...a, id: 'grooms_' + (i + 1) })));
  guard('either', () => {
    const F = field(M, two()); F.start('loc_south'); F.step(20); ok('two ways: while nobody has seen him the fight sleeps, nobody comes', F.men().length === 2 && F.men().every((n) => n.task === 'stand_guard') && !F.born.length, F.men().map((n) => n.task)); for (const n of F.men()) { F.s.damage(n, 9999, true); F.step(0.5); } F.step(1); ok('both taken unseen: the stage is over by the quiet way', F.over('silent') && !F.over('brawl') && F.g.runner.ctx.stageId === 'two');
    const G = field(M, two()); G.start('loc_south'); G.step(1); G.s.damage(G.men()[0], 20, true); const P = G.player(); G.step(2, P); ok('one cries out: the quiet way is closed, the other goes on, nothing has failed', G.goal('silent').state === 'left' && G.goal('brawl').state === 'active' && G.g.runner.state === 'stage' && G.flags.get('m.alarm') === true, [G.goal('silent').state, G.goal('brawl').state]); G.step(60, () => { P(); return G.g.runner.ctx.stageId === 'one'; }); ok('five men in two groups, and the stage is over by the fight', G.over('brawl') && !G.over('silent') && G.downs.length === 5, G.downs.length);
  });
  guard('one way lost', () => { const F = field(M, mission([{ id: 'past', type: 'reach_unseen', hud, location: 'loc_north', params: { way: 'a', watchers: ['watch_1'] } }, waves({ way: 'b', groups: [{ count: 2 }] }, { target: 'npc_x_guard' })], { complete_when: 'any' }, W2)); F.start('loc_south'); F.step(0.3); F.bus.emit('WatcherAlert', { watcherEntityId: F.goal('past').ctx.entityIdOf('watch_1'), meter: 1 }); F.step(1); ok('seen on the way past them: that way is lost, the mission is not, the other way is open', F.goal('past') && F.goal('past').state === 'failed' && F.g.runner.state === 'stage' && F.goal('brawl').state === 'active', [F.g.runner.state]); });

  const seeWays = (F, lang = 'en') => { const H = F.hud; H.lang = lang; H.setWays = (w) => { H.ways = w; }; H.wayMarks = (m) => { H.marks = m; }; F.s.twoWays.g.cine = null; F.s.twoWays.g.inputLocked = () => false; return () => F.s.twoWays.update(DT); };
  guard('seen, the other way is no fight', () => {
    const F = field(M, mission([Q({ way: 'a' }, { count: 2 }), { id: 'wake', type: 'talk_to', hud: { en: 'Or wake him', hi: 'x' }, target: 'npc_x_friend', location: 'loc_out', params: { way: 'b' } }], { complete_when: 'any' }, W2)), W = seeWays(F); F.start('loc_south'); F.step(0.5, W); ok('a line that begins with "Or" gets no second one', F.hud.ways.rest[0].text === 'Wake him' && F.hud.marks.map((m) => m.word).join() === 'Quiet,Talk', F.hud.ways.rest); F.s.damage(F.men()[0], 20, true); F.step(2, W);
    ok('seen, and the other way is to wake a friend: both stay open, the men here fight and count, and it says so', F.goal('silent').state === 'active' && F.goal('wake').state === 'active' && F.flags.get('m.alarm') === true && F.hud.note === 'You were seen · 2 left' && F.hud.marks.map((m) => m.word).join() === 'Fight,Talk', [F.goal('silent').state, F.hud.note]); const P = F.player(); F.step(40, () => { P(); return !F.over('silent'); }); ok('and they can be felled here', F.over('silent'));
  });
  guard('won by the other way', () => { const F = field(M, mission([{ id: 'past', type: 'reach_unseen', hud, location: 'loc_north', params: { way: 'a' } }, waves({ way: 'b', groups: [{ count: 1 }] }, { target: 'npc_x_guard' })], { complete_when: 'any' }, W2.slice(0, 1))); F.start('loc_south'); F.step(0.3); F.goal('past').state = 'failed'; F.step(0.5); const P = F.player(); F.step(40, () => { P(); return !F.over('brawl'); }); F.step(1); ok('one way lost, the other won: the stage is won', F.over('brawl') && F.g.runner.state === 'stage' && F.g.runner.stage?.id !== 'one', F.g.runner.state); });
  // both are on the screen: two lines, two marks, each with a word of its own
  guard('two marks', () => {
    const F = field(M, two()), W = seeWays(F); F.start('loc_south'); F.step(1, W); const H = F.hud, w = H.ways; ok('two ways: the second stands under the first with "or", and how it stands', w && w.first === 'a' && w.or === 'or' && w.rest.length === 1 && w.rest[0].way === 'b' && w.rest[0].text === 'x', w);
    ok('two marks in the world, one word each, with the metres', H.marks && H.marks.length === 2 && H.marks.map((m) => `${m.way} ${m.word}`).join() === 'a Quiet,b Fight' && H.marks.every((m) => m.m > 40 && m.m < 150 && Number.isFinite(m.x) && Number.isFinite(m.y)), H.marks);
    ok('behind him: an arrow, not a mark in the sky', H.marks.every((m) => !m.seen && m.y > 360), H.marks.map((m) => m.seen)); F.g.state.camYaw += Math.PI; F.look(); F.step(0.5, W); ok('he turns to them: the marks stand over them', H.marks.every((m) => m.seen && m.y > 0 && m.y < 720), H.marks.map((m) => [m.seen, Math.round(m.y)])); F.g.cine = {}; F.step(0.1, W); ok('none in a scene', H.marks === null); F.g.cine = null;
    F.s.damage(F.men()[0], 20, true); F.step(2, W); ok('one way closed: one goal, as ever', H.ways === null && H.marks === null);
    const G = field(M, two()), X = seeWays(G, 'hi'); G.start('loc_south'); G.step(0.5, X); ok('in Hindi too', G.hud.ways.or === 'या' && G.hud.marks.map((m) => m.word).join() === 'चुपचाप,लड़िए', G.hud.marks.map((m) => m.word));
    const O = field(M, mission([waves({}, { count: 2 }), { id: 'go', type: 'go_to', hud, location: 'loc_north' }], { complete_when: 'any' }, MEN(2, 'loc_door'))), Y = seeWays(O); O.start('loc_south'); O.step(1, Y); ok('a stage of today with "any" and no ways: nothing new on the screen', O.hud.ways === undefined && O.hud.marks === undefined);
  });
  // ---------------------------------------------------------------- slow time with the bow, told once where archers stand off
  guard('slow time', () => {
    const go = (groups) => { const F = field(M, mission([waves(groups ? { groups: [{ count: 2 }] } : {}, { count: 2 })], {}, MEN(2, 'loc_far'))), said = []; F.hud.showHint = (t) => said.push(t); F.start(); F.step(0.5); const h = F.hc, S = F.s.slowShot; h.bow = { aiming: false, focus: false, volley: null }; h.weapons = { back: 'bow', selected: 'sword', bowReady: false, arrows: 12 }; h.input = { device: 'touch' };
      F.men().forEach((n, i) => { n.tac = { kind: 'archer', engaged: true }; n.pos.copy(F.g.heroF0()); n.pos.x += 22 + i * 3; }); return { F, h, S, said, tick: (n = 14) => { for (let i = 0; i < n; i++) S.update(DT); } }; };
    const A = go(true); A.tick(); A.h.weapons.bowReady = true; A.tick(); A.h.bow.aiming = true; A.tick(); A.h.bow.focus = true; A.tick(); A.h.bow.volley = {}; A.tick();
    ok('archers stand off and he has a bow: bow, hold, Focus, tap and let go, one after the other', A.said.length === 5 && [/bow/, /Draw/, /Focus/, /Tap each/, /All at once/].every((r, i) => r.test(A.said[i])), A.said); A.h.bow = { aiming: false, focus: false, volley: null }; A.tick(40); ok('once in a save', A.said.length === 5 && A.F.flags.get('hint.slow_shot') === true);
    const Z = go(true); Z.F.hud.hintBox = {}; Z.F.hud.showHint = (t) => { Z.F.hud.lastHint = t; Z.said.push(t); }; Z.tick(); Z.F.hud.showHint('An archer aims.'); Z.tick(80); ok('another word of the fight lay over it: it is said again', Z.said.at(-1) === Z.said[0] && Z.said.length === 3, Z.said);
    const B = go(true); B.h.weapons.back = 'mace'; B.tick(40); ok('without a bow nothing is said', !B.said.length, B.said); const C = go(false); C.tick(40); ok('in a fight of today nothing is said', !C.said.length, C.said); const D = go(true); D.tick(14); for (let i = 0; i < 700; i++) D.S.update(DT); const n = D.said.length; D.tick(100); ok('who fights on with his sword is left in peace', n === 2 && D.said[1] === null && D.said.length === 2, D.said);
  });

  // ---------------------------------------------------------------- a stone draws him off
  const throwAt = (F, id, dx = 0, dy = 0) => { const p = PLACES[id]; F.noises.push({ p: F.g.sceneOf(F.g.onGround(F.g.kmToF0({ x: 8 + (p[0] + dx) / 1000, y: 9 + (p[1] + dy) / 1000 }))), r: 8, t: 3 }); };
  guard('lure', () => {
    const F = field(M, mission([{ id: 'past', type: 'reach_unseen', hud, location: 'loc_north', params: { lure: true, watchers: ['watch_1'], seen_flag: 'm.seen' } }], {}, W2.map((a) => ({ ...a, task: 'stand_guard' })))); F.start('loc_south'); F.step(0.5); const n = F.men().find((k) => k.localId === 'watch_1'), post = n.pos.clone(), o = F.men().find((k) => k !== n), post2 = o.pos.clone();
    ok('stones lie at his feet, and he is told what they are for', F.stones.length >= 2 && F.words.some((w) => /stone/i.test(w)), F.words); throwAt(F, 'loc_door', 14, 4); let far = 0, t = null; F.step(40, () => { far = Math.max(far, dist(n.pos, post)); if (t === null && far > 5 && dist(n.pos, post) < 1) t = F.time; });
    ok('the guard walks to where the stone fell, looks, and is on his post again', far > 9 && t !== null && t < 38 && !n.lure && !n.ai, { far: Math.round(far), t }); ok('who is no guard of this goal stays', dist(o.pos, post2) < 0.5); throwAt(F, 'loc_south', 0, 0); F.step(5); ok('a stone too far off is not heard', dist(n.pos, post) < 1);
  });
  guard('lure quiet', () => { const F = field(M, mission([Q({}, { count: 2 })], {}, W2)); F.start('loc_south'); F.step(0.5); const n = F.men()[0], p = n.pos.clone(); throwAt(F, 'loc_door', -10, -3); F.step(6); const went = dist(n.pos, p); F.s.damage(n, 9999, true); F.step(1); ok('a guard to be taken unseen goes after a stone as well, and can be taken there', went > 5 && !F.flags.get('m.alarm') && F.downs.length === 1, Math.round(went)); });

  // ---------------------------------------------------------------- the fights of today
  guard('old', () => {
    const F = field(M, mission([waves({}, { count: 6 })], {}, MEN(1, 'loc_door').map((a) => ({ ...a, id: 'grooms' })))); F.start(); F.step(1); const L = F.men(); ok('an old goal of six men with one body: two stand beside him, as before, no note', L.length === 3 && F.hud.note === null && L.filter((n) => n.extraFor === 'brawl').length === 2 && !L.some((n) => n.oneMan) && !F.s.fights.on.size, L.length); const P = F.player(); F.step(60, () => { P(); return !F.over('brawl'); }); ok('and they stand for the rest', F.over('brawl') && F.downs.length === 6, F.downs.length);
  });
}
const M = await code(); all(M); const first = failed;
if (process.env.PROVE !== '0' && !first) {
  // each repair taken out of the page's code: the check that is there for it must fail
  const cuts = [
    ['the fallen stay for ever', 'game/mission_fights.js', "b.on('StageStarted', (e) => this.cleared(e));", '', /its fallen are gone too/],
    ['hard_men is not used', 'game/mission.js', 'new T(menNow(def), ctx)', 'new T(def, ctx)', /hard_men|on Hard/],
    ['a man of a group stands for several', 'game/systems.js', 'x.downsLeft = x.oneMan ? 1 : Math', 'x.downsLeft = Math', /each once/],
    ['no breath: the next group waits for its clock', 'game/mission_fights.js', ' || (!!last && F.idle > BREATH_S)', '', /do not wait for their 90 s/],
    ['a man gone or dead by another hand is waited for', 'game/mission_fights.js', 'if (m.lost > 0.6) this.count(m, true);', '', /died by another hand/],
    ['in the water he stays', 'game/mission_fights.js', 'if (m.wet > WET_S || m.stuck > STUCK_S || D > 170)', 'if (D > 170)', /river|never gets nearer/],
    ['no unseen place, nobody comes', 'game/mission_fights.js', 'this.time - q.lackT > LACK_S && q.from', 'false && q.from', /no unseen place/],
    ['behind a wall he stays', 'game/mission_fights.js', 'if (m.wall > WALL_S)', 'if (false)', /behind a wall/],
    ['they come out of the air', 'game/mission_fights.js', 'if (!this.hidden(q)) { if (D > 40) open.push([q, D, L]); continue; }', '', /before his eyes|out of his sight/],
    ['one struck keeps silent', 'game/mission_fights.js', "if (m.cry > CRY_S) return this.cry(F, 'struck', m);", '', /cries out after a moment|quiet way is closed/],
    ['a way lost fails the mission though the other was won', 'game/mission.js', "(q.state === 'active' || q.state === 'done') && P(q.def, 'way')", "q.state === 'active' && P(q.def, 'way')", /the other won/],
    ['the second way is not on the screen', 'game/systems.js', 'this.twoWays = new TwoWays(this);', 'this.twoWays = { g: game, update() {} };', /second stands under|two marks/],
    ['the fight does not sleep', 'game/mission_fights.js', "F.asleep = !F.quiet && !!o && !!(F.men.length || d.location || isQuiet(o.def));", 'F.asleep = false;', /sleeps/],
  ];
  for (const [what, file, now, then, re] of cuts) { const own = /mission\.js$/.test(file), was = MissionRunner; if (own) MissionRunner = (await runner([file, now, then])).MissionRunner; const C = own ? M : await code([[file, now, then]]); failed = 0; bad = []; only = what; all(C); only = null; MissionRunner = was; const hit = bad.some((b) => re.test(b)); failed = 0; console.log(`${hit ? 'ok  ' : 'FAIL'} PROOF without the repair (${what}) the check fails${hit ? '' : ' ' + JSON.stringify(bad)}`); if (!hit) globalThis.unproved = (globalThis.unproved || 0) + 1; }
}
const wrong = first + (globalThis.unproved || 0); console.log(wrong ? `${wrong} FAILED` : 'PASSED'); process.exit(wrong ? 1 : 0);
