// The cues of a mission (src/game/mission_cues.js, wait_hands.js; docs/design/26-big-missions.md N2, N4, N6, N8): set_music, look, "if"
// on actions and goals, and a wait with something for the hands.  With small missions of its own (never shipped).
//   0  without a browser: the rules, with the game's own runner (mission.js) and its own Cues class; also the world's real
//      missions, which use none of it yet, are played by the runner as before (engine-tests and the other tests see to that)
//   1  in the browser, by touch at 800x360: each cue on a street of the first town, and that the mood, the camera, the clocks and
//      the stick are the player's again after the end, a fail, a retry, a skip and a loaded save
//   node test_mission_cues.mjs        SIM_ONLY=1: only part 0      Pictures: out/mission_cues
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url'; import * as esbuild from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'mission_cues'); let bad = 0, n = 0;
const ok = (yes, what, more) => { n++; if (!yes) bad++; console.log(`${yes ? 'ok  ' : 'FAIL'} ${what}${more !== undefined ? ' ' + JSON.stringify(more).slice(0, 700) : ''}`); };
const none = () => {}, T = (en) => ({ en, hi: en });

// ======================================================================= 0. without a browser
{
  let clock = 1000; const real = performance.now; globalThis.window ??= globalThis; globalThis.location ??= { search: '', href: 'http://x/' }; globalThis.addEventListener ??= none; globalThis.document ??= undefined;
  const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'cues_')), out = path.join(dir, 'o.mjs');
  await esbuild.build({ stdin: { contents: "export { Bus, MissionRunner, goalsOf } from './src/game/mission.js'; export { Cues, places, meetsBody, SILENCE_MOST } from './src/game/mission_cues.js'; export { WaitHands, HANDS } from './src/game/wait_hands.js'; export { callOf } from './src/audio/music.js'; export { access } from './src/ui/access.js'; export { Vector3, PerspectiveCamera, Group, Quaternion } from 'three';", resolveDir: HERE }, bundle: true, format: 'esm', platform: 'browser', outfile: out, logLevel: 'error', loader: { '.txt': 'text' } });
  const { Bus, MissionRunner, goalsOf, Cues, meetsBody, SILENCE_MOST, HANDS, callOf, access, Vector3, PerspectiveCamera, Group } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true }); performance.now = () => clock;
  const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);

  // the game as the cues see it: flat ground, walls { a, b, c, d: a box in x and z, h }, people, one hero; and the real runner on it
  function game({ walls = [], people = {}, stages, dialogue = [], retry = { from: 'checkpoint', skip_after_fails: 1 }, foes = [] }) {
    const G = { x: 0, z: 0, stings: [], hidden: 0 }, cross = (a, b) => walls.some((w) => { for (let i = 0; i <= 200; i++) { const p = a.clone().lerp(b, i / 200); if (p.x > w.a && p.x < w.b && p.z > w.c && p.z < w.d && p.y < (w.h ?? 9)) return true; } return false; });
    const cam = new PerspectiveCamera(); cam.position.set(0, 2.4, 4); cam.lookAt(0, 1.6, 0);
    const npcs = new Map(Object.entries(people).map(([id, p]) => [id, { id, npcId: id, localId: id, pos: V(p[0], 0, p[1]), yaw: p[2] || 0, height: 1.75, loaded: true }]));
    const g = G.g = { npcs, props: new Map(), camera: cam, cine: null, camOverride: null, state: { pos: V(), speed: 0, camYaw: 1, camPitch: 0.2, camDist: 4, yaw: 0 }, root: new Group(), hud: { lang: 'en', letterboxOn: (on) => { G.bars = on; } }, sys: { view: { on: null, show: (...a) => { G.far = a; g.sys.view.on = a; }, end: () => { g.sys.view.on = null; } }, heroHp: 100 }, heat: { level: 0 }, fadeEl: { classList: { toggle: (_, on) => { G.dark = on; } } },
      c: { heroControls: { melee: { foes: () => foes.map((p) => ({ pos: (v) => v.set(p[0], 0, p[1]) })) }, ui: { restStick: () => { G.rested = (G.rested || 0) + 1; } }, mount: { riding: false } } }, world: { heightAt: () => 0 }, ground: () => 0, face: (q) => V(q.pos.x, 1.6, q.pos.z), sceneOf: (v) => v.clone(), location: (id) => ({ loc_a: { x: 0.02, y: 0 }, loc_b: { x: 0, y: 0.02 }, loc_far: { x: 0.9, y: 0 } })[id] || null, kmToF0: (p) => V(p.x * 1000, 0, -p.y * 1000), f0ToKm: (v) => ({ x: v.x / 1000, y: -v.z / 1000 }),
      npcByMission: (id) => npcs.get(id) || null, lineOfSight: (a, b) => !cross(a, b), hub: null };
    const cues = G.cues = g.cues = new Cues(g, { music: { sting: (k) => G.stings.push(k) } }); const hud = new Proxy({}, { get: (t, k) => t[k] || none });
    g.hub = { bus: new Bus(), flags: new Map(), hud, log: none, lookup: () => null, cues, progress: { chapter: 1, dharma: 0, standing: {}, skill: {}, xp: 0, level: 1, grade: 'padati', kingsMen: 0 }, clock: { hour: 9, day: 1, setHour: none, setMoon: none, setAir: none }, inventory: { count: () => 0, give: none, take: none, nishka: () => 0, addNishka: none },
      world: { heroId: 'p_sainik', playerPosition: () => ({ x: G.x, y: G.z }), resolveLocation: (id) => g.location(id), position: () => null, spawnProp: none, despawn: none }, npcs: { spawn: (r) => { G.spawned = [...(G.spawned || []), r.localId || r.id]; return 'e' + (G.k = (G.k || 0) + 1); }, setTask: none, position: () => ({ x: 0, y: 0 }), isDead: () => false, isDown: () => false, wasHurtByPlayer: () => false, exists: () => true, despawn: none } };
    const def = { id: 'm', title: T('m'), start_stage: stages[0].id, retry, stages, dialogue }, R = G.R = g.runner = new MissionRunner(g.hub, { m: def }); R.barsOn = () => !!g.cine || cues.showing;
    G.tick = (s, f) => { for (let t = 0; t < s - 1e-9; t += 0.05) { clock += 50; cues.tick(0.05); R.tick(0.05); if (g.camOverride) { const c = g.camOverride(); if (c) { G.path = [...(G.path || []), c.pos.clone()]; } } if (f) f(t); } }; G.go = (loc) => { const p = g.location(loc); G.x = p.x; G.z = p.y; }; G.flag = (k, v = true) => g.hub.flags.set(k, v); return G;
  }
  const go = (id, loc = 'loc_a', o = {}) => ({ id, type: 'go_to', hud: T(id), location: loc, radius_m: 5, ...o }), fail = [{ id: 'f', when: { type: 'flag', flag: 'x', equals: true }, reason: T('f') }];

  // ---- N2
  {
    const G = game({ stages: [{ id: 's', checkpoint: true, on_enter: [{ do: 'set_music', value: 'chase', sting: 'conch' }], objectives: [go('a')], fail, next: 't' }, { id: 't', objectives: [go('b', 'loc_b')], next: 'pass' }] }), R = G.R, M = G.cues;
    const fails = () => { G.flag('x'); G.tick(0.2); const s = R.state; G.flag('x', false); return s === 'failed'; };
    R.start('m'); ok(M.mood === 'chase' && G.stings.join() === 'conch', 'music: the mood is called, the conch is blown once', G.stings);
    ok(fails() && M.mood === null, 'music: a fail gives the mood back'); R.retry(); ok(M.mood === 'chase', 'music: after Retry the stage calls it anew');
    M.music('tension'); R.failMission && fails(); R.retry(); ok(M.mood === 'chase', 'music: a Retry gives back what was called later, and only the stage\'s own call is heard');
    fails(); R.skip(); G.tick(0.2); ok(R.ctx.stageId === 't' && M.mood === null, 'music: Skip this part gives it back', R.ctx.stageId);
    R.quit(); R.start('m'); ok(M.mood === 'chase', 'music: called again in a new run'); R.quit(); ok(M.mood === null, 'music: a mission that is left (a save is loaded) gives it back');
    R.start('m'); G.go('loc_a'); G.tick(1); ok(R.ctx.stageId === 't' && M.mood === 'chase', 'music: the mood lasts over the stages'); G.go('loc_b'); G.tick(1); ok(!R.ctx && M.mood === null, 'music: the end gives it back');
    M.music('silence', null, 4); G.tick(3.5); const still = M.mood; G.tick(1); ok(still === 'silence' && M.mood === null, 'music: a silence of 4 s ends by itself'); M.music('silence', null, 500); G.tick(SILENCE_MOST + 1); ok(M.mood === null, `music: no silence is longer than ${SILENCE_MOST} s`);
    M.music('tension'); M.music(undefined, 'swell'); ok(M.mood === 'tension' && G.stings.at(-1) === 'swell', 'music: a sting alone leaves the mood'); M.music('auto'); ok(M.mood === null, 'music: auto gives it back');
    ok(callOf('calm', true) === 'combat' && callOf('explore', true) === 'combat' && callOf('silence', true) === 'silence' && callOf('chase', true) === 'chase' && callOf('calm', false) === 'calm' && callOf(null, true) === null, 'music: only a quiet mood gives way while a fight is on him');
  }

  // ---- N4
  {
    const not = (f) => ({ type: 'not', of: [{ type: 'flag', flag: f }] }), stages = [{ id: 's', checkpoint: true,
      on_enter: [{ do: 'set_flag', flag: 'friend', if: { type: 'flag', flag: 'prep' } }, { do: 'spawn_npc', id: 'friend', npc: 'npc_x_friend', location: 'loc_b', if: { type: 'flag', flag: 'friend' } }],
      objectives: [go('door', 'loc_a', { if: not('friend') }), go('home', 'loc_b', { params: { after: 'door' } }), { id: 'keep', type: 'wait', hud: T('keep'), params: { until_objective: 'door' } }], fail, next: 'pass' }];
    for (const prep of [false, true]) {
      const G = game({ stages }); G.flag('prep', prep); G.R.start('m'); const c = G.R.ctx, ids = c.stage.objectives.map((o) => o.id).join();
      ok(ids === (prep ? 'home,keep' : 'door,home,keep'), `if: the stage ${prep ? 'with' : 'without'} the preparation has its goals`, ids); ok(!!(G.spawned || []).length === prep, `if: the friend ${prep ? 'comes' : 'does not come'}`);
      ok(G.R.tracker.active.filter((o) => o.state === 'active').map((o) => o.def.id).includes(prep ? 'home' : 'door') && goalsOf(c, G.R.missions.m.stages[0]).length === (prep ? 2 : 3), 'if: the goal whose turn it is, for the line, the mark and the card');
      if (prep) { G.go('loc_b'); G.tick(0.6); ok(!G.R.ctx, 'if: a goal left out blocks neither the goal after it nor a wait that lasts as long as it, nor the end'); }
      else { G.go('loc_b'); G.tick(0.6); ok(!!G.R.ctx, 'if: with it, it is asked for'); G.go('loc_a'); G.tick(0.6); G.go('loc_b'); G.tick(0.6); ok(!G.R.ctx, 'if: and done, the mission ends'); }
    }
    // it is decided as the stage begins: a flag that changes later takes no goal away and brings none
    const G = game({ stages: [{ id: 's', checkpoint: true, objectives: [go('one'), go('two', 'loc_b', { if: { type: 'flag', flag: 'late' } })], fail, next: 'pass' }] }); G.R.start('m'); G.flag('late'); G.tick(0.5); ok(G.R.ctx.stage.objectives.length === 1, 'if: decided once, as the stage begins'); G.flag('x'); G.tick(0.2); G.flag('x', false); G.R.retry(); ok(G.R.ctx.stage.objectives.length === 2, 'if: and anew at a Retry');
    const E = game({ stages: [{ id: 's', checkpoint: true, objectives: [go('one', 'loc_a', { if: { type: 'flag', flag: 'never' } })], next: 't' }, { id: 't', objectives: [go('b', 'loc_b')], next: 'pass' }] }); E.R.start('m'); E.tick(0.3); ok(E.R.ctx.stageId === 't', 'if: a stage with every goal left out is passed at once, never a dead end');
    const plain = game({ stages: [{ id: 's', checkpoint: true, objectives: [go('one')], next: 'pass' }] }); plain.R.start('m'); ok(plain.R.ctx.stage === plain.R.missions.m.stages[0], 'if: a stage without it is the file\'s own, untouched');
  }

  // ---- N6
  const lookAt = (a, o = {}) => game({ ...o, stages: [{ id: 's', checkpoint: true, on_enter: [{ do: 'look', ...a }, { do: 'set_flag', flag: 'after' }], objectives: [{ id: 'w', type: 'wait', hud: T('w'), time_limit_s: 30 }], fail, next: 'pass' }] });
  const back = (G) => !G.g.camOverride && !G.bars && !G.dark && G.g.state.camYaw === 1 && G.g.state.camDist === 4 && !G.cues.showing && G.g.camera.position.distanceTo(V(0, 2.4, 4)) < 1e-6;
  {
    const G = lookAt({ target: 'npc_x_man', seconds: 2 }, { people: { npc_x_man: [8, -6, 2.2] } }), t0 = clock; let shown = 0, locked = 0, first = null; G.R.start('m');
    G.tick(6, () => { const o = G.cues.on; if (o && o.phase === 'look') shown += 0.05; if (G.cues.showing) { locked++; if (G.g.hub.flags.get('after')) first = 'too soon'; } G.g.state.camYaw = G.cues.showing ? 3 : G.g.state.camYaw; });
    ok(shown > 1.8 && shown < 2.4 && !first, 'look: 2 s of it, and what follows waits', { shown: +shown.toFixed(2) }); G.g.state.camYaw = 1; ok(back(G) && G.rested === 1 && G.g.hub.flags.get('after'), 'look: the camera, the view and the stick are his again');
    const steps = G.path.slice(1).map((p, i) => p.distanceTo(G.path[i])); ok(Math.max(...steps) < 2.2 && G.path.length > 40, 'look: the camera glides, it never jumps', { longest: +Math.max(...steps).toFixed(2), pictures: G.path.length });
    const end = G.path[Math.floor(G.path.length / 2)], man = V(8, 0, -6); ok(end.distanceTo(man) < 5.5 && !meetsBody(end, V(8, 1.4, -6), V(0, 0, 0)), 'look: near him, with nobody before the lens', end.toArray().map((x) => +x.toFixed(1)));
    G.path = []; G.flag('x'); G.tick(0.2); G.flag('x', false); G.R.retry(); G.tick(1); ok(!G.path.length && !G.cues.on, 'look: once in a run, not again at a Retry');
  }
  {   // a wall between: the camera goes round or through the dark, never through it, and sees the man
    const walls = [{ a: -9, b: 9, c: -4.2, d: -3.8, h: 5 }], G = lookAt({ target: 'npc_x_man', seconds: 1 }, { walls, people: { npc_x_man: [0, -8, 0] } }); let through = 0, last = null; G.R.start('m');
    G.tick(5, () => { const p = G.path && G.path.at(-1); if (G.cues.showing && last && p && !G.dark && !G.g.lineOfSight(last, p)) through++; last = G.cues.showing && !G.dark ? p : null; if (G.cues.on && G.cues.on.phase === 'look') G.eye = p; }); ok(!through && G.path && G.path.every((p) => !(p.z > -4.2 && p.z < -3.8 && p.y < 5)), 'look: never through a wall', { through }); ok(G.eye && G.eye.z < -4.2 && G.g.lineOfSight(G.eye, V(0, 1.38, -8)) && back(G), 'look: it sees him behind it, and gives the picture back');
    const box = [{ a: -1, b: 1, c: -9, d: -7, h: 9 }], N = lookAt({ target: 'npc_x_man' }, { walls: box, people: { npc_x_man: [0, -8, 0] } }); N.R.start('m'); N.tick(1); ok(!N.path && N.g.hub.flags.get('after') && back(N), 'look: no clear view from anywhere: left out, the mission goes on', N.cues.log);
    const crowd = { npc_x_man: [0, -8, 0] }; for (let i = 0; i < 12; i++) crowd['c' + i] = [Math.sin(i * 0.52) * 1.6, -8 + Math.cos(i * 0.52) * 1.6]; const C = lookAt({ target: 'npc_x_man', seconds: 1 }, { people: crowd }); C.R.start('m'); C.tick(4); ok(!C.path || C.path.every((p) => ![...C.g.npcs.values()].some((q) => meetsBody(p, p, q.pos, 1.75, 0.3))), 'look: never through a head in a crowd', C.cues.log);
  }
  {
    const G = lookAt({ location: 'loc_b', seconds: 5 }); G.R.start('m'); G.tick(1.6); const was = G.cues.on && G.cues.on.phase; G.cues.tap(); G.tick(1.4); ok(was === 'look' && back(G) && G.cues.last.why === 'a tap', 'look: a tap ends it', { was }); ok(G.R.ctx, 'look: and the mission goes on');
    const K = lookAt({ location: 'loc_b', seconds: 5 }); K.R.start('m'); K.tick(1.6); K.cues.key({ code: 'KeyE' }); K.tick(1.4); ok(back(K), 'look: a key ends it too');
    for (const [what, o, f] of [['a foe is at hand', { foes: [[5, 5]] }], ['the watch hunts him', {}, (g) => { g.heat.level = 2; }], ['a scene plays', {}, (g) => { g.cine = {}; }], ['a small game is open', {}, (g) => { g.sys.mg = {}; }]]) { const L = lookAt({ location: 'loc_b' }, o); if (f) f(L.g); L.R.start('m'); L.tick(0.5); ok(!L.path && !L.g.camOverride && L.g.hub.flags.get('after'), `look: left out when ${what}`, L.cues.log.at(-1)); }
    const D = lookAt({ location: 'loc_b', seconds: 3 }, { foes: [[60, 5]] }); D.R.start('m'); D.tick(2); ok(D.cues.showing, 'look: a foe far off does not hinder it'); D.flag('x'); D.tick(0.1); ok(D.R.state === 'failed' && !D.g.camOverride && !D.bars && !D.dark, 'look: a fail gives the picture back at once'); D.flag('x', false);
    const Q = lookAt({ location: 'loc_b', seconds: 3 }); Q.R.start('m'); Q.tick(2); Q.R.quit(); ok(back(Q), 'look: so does a mission that is left');
    const F = lookAt({ location: 'loc_far', seconds: 3, m: 80 }); F.R.start('m'); F.tick(0.5); ok(F.far && F.far[0] === 'loc_far' && F.far[4] === 80 && !F.g.hub.flags.get('after'), 'look: a place far off is seen from the lookout'); F.g.sys.view.on = null; F.far[2](); F.tick(0.2); ok(F.g.hub.flags.get('after') && !F.cues.on, 'look: and after it the mission goes on');
    access.calm = true; const A = lookAt({ location: 'loc_b', seconds: 2 }); A.R.start('m'); A.tick(5); access.calm = false; const move = A.path.slice(1).reduce((s, p, i) => s + p.distanceTo(A.path[i]), 0); ok(A.path.length > 20 && move < 0.01 && back(A), 'look: with less camera movement the camera stands still, a short dark moment before and after', { metres: +move.toFixed(2), pictures: A.path.length });
    const X = game({ stages: [{ id: 's', checkpoint: true, on_enter: [{ do: 'start_timer', timer: 'x', seconds: 20 }, { do: 'look', location: 'loc_b', seconds: 4 }], objectives: [go('a')], next: 'pass' }] }); X.R.start('m'); X.tick(0.1); const a = X.R.ctx.timers.get('x').left ?? X.R.ctx.timers.get('x').remaining; X.tick(4); const b = X.R.ctx.timers.get('x').left ?? X.R.ctx.timers.get('x').remaining; ok(typeof a === 'number' && a - b < 0.2, 'look: no clock runs meanwhile', { a, b });
  }

  // ---- N8
  const waits = (hands, params = {}, s = 14) => game({ stages: [{ id: 's', checkpoint: true, objectives: [{ id: 'w', type: 'wait', hud: T('w'), time_limit_s: s, params: { hands, ...params } }], fail: [{ id: 'l', when: { type: 'flag', flag: 'lost', equals: true }, reason: T('l') }], next: 'pass' }] });
  for (const kind of Object.keys(HANDS)) {
    const idle = waits(kind); idle.R.start('m'); let shown = 0; idle.tick(13.5, () => { if (idle.cues.hands.shown) shown += 0.05; }); ok(shown > 13 && idle.R.state === 'stage' && !idle.cues.hands.miss, `hands ${kind}: there all the time he waits, and no miss is told to him who leaves it alone`, { shown: +shown.toFixed(1), miss: idle.cues.hands.miss }); idle.tick(1); ok(!idle.R.ctx && !idle.cues.hands.shown, `hands ${kind}: left alone, the wait ends all the same`);
    const good = waits(kind, { hands_flag: 'well', hands_good_counter: 'n' }, 20), H = good.cues.hands; good.R.start('m'); const end = good.g.hub.flags; let well = false, cnt = 0; good.tick(19.8, () => { const g = H.game; if (!g) return; g.G.down = () => { if (!H.held) H.press(); }; g.G.up = () => H.letGo(); if (kind === 'beat') H.held = false; g.bot(false); well = well || !!end.get('well'); if (good.R.ctx) cnt = good.R.ctx.counters.get('n') || 0; }); ok(H.good >= 2 && well && cnt === H.good, `hands ${kind}: done well, round after round, and the mission hears of it`, { good: H.good, miss: H.miss });
    const wild = waits(kind, { hands_fail_flag: 'lost', hands_misses: 2 }, 60), W = wild.cues.hands; wild.R.start('m'); wild.tick(58, () => { if (wild.R.state === 'stage' && !W.held && kind !== 'beat') W.press(); }); ok(wild.R.state === 'failed' && !W.shown, `hands ${kind}: a mission that says so may fail on it`, { miss: W.miss });
    const soft = waits(kind, {}, 30), S = soft.cues.hands; soft.R.start('m'); let k = 0; soft.tick(28, () => { if (kind === 'beat' && ++k % 7 === 0) S.letGo(); if (!S.held) S.press(); }); ok(soft.R.state === 'stage' && S.miss > 0, `hands ${kind}: else no miss costs him anything`, { miss: S.miss });
  }
  { const G = waits('hush'); G.R.start('m'); G.tick(1); G.g.cine = {}; G.tick(0.1); const hid = !G.cues.hands.shown; G.g.cine = null; G.tick(0.1); ok(hid && G.cues.hands.shown, 'hands: put away for a scene, there again after it'); G.R.quit(); ok(!G.cues.hands.shown, 'hands: gone with the mission'); const P = waits('none'); P.R.start('m'); P.tick(1); ok(!P.cues.hands.shown, 'hands: a wait without them has none'); }
  performance.now = real;
}
if (process.env.SIM_ONLY) { console.log(bad ? `MISSION CUES: ${bad} of ${n} FAILED` : `MISSION CUES: ALL ${n} PASSED (no browser)`); process.exit(bad ? 1 : 0); }

// ======================================================================= 1. in the browser, by touch at 800x360
const { serve } = await import('./serve.mjs'); const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
fs.mkdirSync(OUT, { recursive: true }); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// the missions of this test: one man, one chariot, places round where he stands
const base = (id, stages) => ({ schema_version: '1.0', id, kind: 'job', title: { en: 'Test of cues', hi: 'Test' }, summary: { en: 'Test', hi: 'Test' }, giver: { npc: 'npc_x_tester', location: 'loc_cue_home', blip: { icon: 'job' } }, availability: { requires: [], repeatable: true }, trigger: { type: 'talk_to_npc', npc: 'npc_x_tester', location: 'loc_cue_home', ask_to_start: false }, kings_men: { allowed: false }, retry: { from: 'checkpoint', skip_after_fails: 1 }, replay: { allowed: true }, start_stage: stages[0].id, stages, dialogue: [], rewards: {} });
const man = { do: 'spawn_npc', id: 'man', npc: 'npc_x_tester', model: 'guard', location: 'loc_cue_man' }, car = { do: 'spawn_prop', id: 'obj_cue_car', model: 'chariot_two_horse', location: 'loc_cue_car' }, lost = [{ id: 'f', when: { type: 'flag', flag: 'test.cue_fail', equals: true }, reason: { en: 'Test fail', hi: 'Test fail' } }];
const H = (en) => ({ en, hi: en }), wait = (id, s, params = {}) => ({ id, type: 'wait', hud: H('Wait here'), time_limit_s: s, params }), DEFS = {
  side_test_cues_music: base('side_test_cues_music', [{ id: 'one', checkpoint: true, on_enter: [man], objectives: [wait('first', 1)], next: 'two' }, { id: 'two', checkpoint: true, on_enter: [{ do: 'set_music', value: 'chase', sting: 'conch' }], objectives: [wait('w', 900)], fail: lost, next: 'three' }, { id: 'three', objectives: [wait('v', 900)], next: 'pass' }]),
  side_test_cues_look: base('side_test_cues_look', [{ id: 'one', checkpoint: true, on_enter: [man, car, { do: 'look', target: 'man', seconds: 2 }, { do: 'set_flag', flag: 'test.cue_1' }, { do: 'look', target: 'obj_cue_car', seconds: 2 }, { do: 'set_flag', flag: 'test.cue_2' }, { do: 'look', location: 'loc_cue_man', seconds: 2, m: 18 }, { do: 'set_flag', flag: 'test.cue_3' }], objectives: [wait('w', 900)], fail: lost, next: 'pass' }]),
  side_test_cues_if: base('side_test_cues_if', [{ id: 'one', checkpoint: true, on_enter: [{ ...man, if: { type: 'flag', flag: 'test.cue_prep', equals: true } }], objectives: [{ id: 'road', type: 'go_to', hud: H('Go to the chariot'), location: 'loc_cue_car', radius_m: 3, if: { type: 'not', of: [{ type: 'flag', flag: 'test.cue_prep', equals: true }] } }, { id: 'gate', type: 'go_to', hud: H('Go to the man'), location: 'loc_cue_man', radius_m: 3, params: { after: 'road' } }], next: 'pass' }]),
  ...Object.fromEntries(['hush', 'steady', 'beat'].map((k) => [`side_test_cues_${k}`, base(`side_test_cues_${k}`, [{ id: 'one', checkpoint: true, objectives: [wait('w', 900, { hands: k })], fail: lost, next: 'pass' }])])),
};
const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 800, height: 360 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' }), page = await ctx.newPage(), errs = []; page.setDefaultTimeout(400000); page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') console.log('  page:', m.text().slice(0, 200)); });
await page.route('**/assets/game/missions/side_test_cues_*.json', (r) => { const id = new URL(r.request().url()).pathname.split('/').pop().replace('.json', ''); return r.fulfill({ json: DEFS[id] }); });
const E = (f, a) => page.evaluate(f, a), shot = (k) => page.screenshot({ path: path.join(OUT, `${k}.png`) }), until = (f, a, ms = 120000) => page.waitForFunction(f, a, { timeout: ms, polling: 50 }).then(() => true, () => false), cdp = await ctx.newCDPSession(page);
const touch = (type, x, y, id = 3) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id }] });
async function open() {
  await page.goto(`http://127.0.0.1:${server.address().port}/?q=low&skipintro=1&encounters=0&dynres=0`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 100 });
}
// the test's places: before him, on free ground he sees
const places = (at) => E((at) => {
  const g = window.__preview.game._game, W = window.__cue = { loc: {} }; const V = g.state.pos.clone().set(0, 0, 0).constructor, h = at ? g.kmToF0(at) : g.heroF0(), see = (p) => { const a = g.sceneOf(g.onGround(h.clone())), b = g.sceneOf(p.clone()); a.y += 1.6; b.y += 1.4; return g.lineOfSight(a, b) && g.lineOfSight(b, a); }, found = [];
  for (const m of [11, 14, 9, 17, 7]) for (let k = 0; k < 16 && found.length < 2; k++) { const a = g.state.yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 8, p = g.onGround(g.free(h.clone().add(new V(Math.sin(a) * m, 0, Math.cos(a) * m)), 4, 1.2)); if (Math.abs(p.y - g.onGround(h.clone()).y) < 1.5 && see(p) && !found.some((q) => q.distanceTo(p) < 8)) found.push(p); }
  const km = (p) => ({ x: g.f0ToKm(p).x, y: g.f0ToKm(p).y }); W.loc = { loc_cue_home: km(h), loc_cue_man: found[0] && km(found[0]), loc_cue_car: found[1] && km(found[1]) };
  for (const id of Object.keys(W.loc)) g.locs.set(id, { id, name: { en: id, hi: id } }); if (!g.__loc) { g.__loc = g.location.bind(g); g.location = (id) => window.__cue.loc[id] || g.__loc(id); } return W.loc;
}, at);
const start = (id) => E(async (i) => { const g = window.__preview.game._game; if (g.runner.busy) g.runner.quit(); g.endCine(true); g.runner.dialogue.stopAll(); g.passResult = null; g.passShown = false; g.hud.failScreen(null); for (const f of [...g.flags.keys()]) if (/^test\./.test(f)) g.flags.delete(f); await g.campaign.load(i); g.def = g.runner.missions[i]; g.runner.start(i); g.hud.card.classList.remove('on'); return g.runner.ctx && g.runner.ctx.stageId; }, id);
const st = () => E(() => { const P = window.__preview, g = P.game._game, m = P.audio.state().music; return { run: g.runner.state, stage: g.runner.ctx && g.runner.ctx.stageId, call: g.cues.mood, mood: m.mood, want: m.mix, gains: m.gains, stings: m.stings, showing: g.cues.showing, cam: !!g.camOverride, bars: document.getElementById('game-ui').classList.contains('cine'), locked: g.inputLocked(), dark: !!(g.fadeEl && g.fadeEl.classList.contains('on')), hands: g.cues.hands.shown, camM: +g.camera.position.distanceTo(g.state.pos).toFixed(1), log: g.cues.log.slice(-6) }; });
const free = (s) => !s.showing && !s.cam && !s.bars && !s.locked && !s.dark && s.camM < 9;
const failNow = async () => { await E(() => window.__preview.game._game.flags.set('test.cue_fail', true)); await until(() => !!window.__preview.game._game.failInfo || window.__preview.game._game.runner.state === 'failed'); await E(() => window.__preview.game._game.flags.set('test.cue_fail', false)); await sleep(400); };
const mood = (m) => until((x) => window.__preview.audio.state().music.mood === x, m, 20000);
// the left thumb on the glass: he walks when the stick is his
const walks = async () => { const a = await E(() => window.__preview.game._game.heroF0().toArray()); await touch('touchStart', 120, 250); await touch('touchMove', 120, 215); await touch('touchMove', 120, 190); await sleep(2500); await touch('touchEnd'); const b = await E(() => window.__preview.game._game.heroF0().toArray()), m = Math.hypot(a[0] - b[0], a[2] - b[2]); await sleep(600); return +m.toFixed(2); };

await open(); await page.touchscreen.tap(400, 180); await sleep(1500); const P0 = await places(); ok(P0.loc_cue_man && P0.loc_cue_car, 'the test has its places', P0); const home = P0.loc_cue_home; await shot('0_place');
await E(() => window.__preview.ui.saveTo('manual_01')).catch((e) => console.log('  save:', String(e).slice(0, 160)));

// ---- N2: the mood called, and given back
{
  await start('side_test_cues_music'); await until(() => window.__preview.game._game.runner.ctx?.stageId === 'two'); ok(await mood('chase'), 'browser music: the chase plays because the mission calls it', await st());
  await failNow(); let s = await st(); ok(!s.call && s.mood !== 'chase' || await until(() => window.__preview.audio.state().music.mood !== 'chase', null, 20000), 'browser music: a fail gives it back', { call: s.call });
  await E(() => window.__preview.game._game.retry()); await sleep(600); ok(await mood('chase'), 'browser music: called anew at the Retry'); await failNow(); await E(() => window.__preview.game._game.runner.skip()); await sleep(900); s = await st(); ok(s.stage === 'three' && !s.call, 'browser music: Skip this part gives it back', { stage: s.stage, call: s.call });
  // the silence: the bed goes down to nothing, steps and wind stay
  await E(() => window.__preview.game._game.cues.music('silence', null, 25)); await mood('silence'); await sleep(3500); const q = await st(), a = await E(() => { const A = window.__preview.audio.state(); return { beds: A.beds, bed: A.bed, steps: A.counts, sfx: A.volumes }; }); ok(Object.values(q.gains).every((v) => v < 0.03) && Object.values(q.want).every((v) => v === 0), 'browser music: in the silence every part of the music is down', q.gains);
  const n0 = await E(() => window.__preview.audio.state().counts), w = await walks(), n1 = await E(() => window.__preview.audio.state().counts), sum = (o) => Object.entries(o || {}).filter(([k]) => /^step/.test(k)).reduce((x, [, v]) => x + v, 0); ok(w > 0.5 && sum(n1) > sum(n0) && Object.values(a.beds || {}).some((v) => (v.gain ?? v) > 0), 'browser music: and his steps and the air round him are heard', { walked: w, steps: sum(n1) - sum(n0), beds: a.beds });
  await E(() => window.__preview.game._game.runner.quit()); await sleep(600); s = await st(); ok(!s.call && s.mood !== 'silence', 'browser music: a mission left gives it back', { call: s.call, mood: s.mood });
  await start('side_test_cues_music'); await until(() => window.__preview.game._game.cues.mood === 'chase'); await E(() => window.__preview.game._game.runner.pass()); await sleep(900); s = await st(); ok(!s.call, 'browser music: the end gives it back', { call: s.call, run: s.run });
}
// ---- N6: he sees a man, a thing, a place
{
  await start('side_test_cues_look'); const seen = {};
  for (const [k, id] of [['man', 'man'], ['chariot', 'obj_cue_car'], ['place', 'loc_cue_man']]) {
    const there = await until((i) => { const o = window.__preview.game._game.cues.on; if (o && o.id === i && o.phase === 'look') { o.hold = 1e9; return true; } return false; }, id); if (!there) { ok(false, `browser look: the ${k}`, await st()); continue; } await sleep(1200); await shot(`look_${k}`);
    const v = await E((i) => { const g = window.__preview.game._game, o = g.cues.on, at = o.T.at().clone(), d = +at.distanceTo(g.camera.position).toFixed(1), clear = g.lineOfSight(g.camera.position.clone(), at.clone().lerp(g.camera.position, Math.min(0.6, (o.T.skin || 0.3) / d))), p = at.project(g.camera), h = g.c.heroControls, hp0 = h.hp(); h.hurt(20); const hp1 = h.hp(); return { m: d, clear, x: +p.x.toFixed(2), y: +p.y.toFixed(2), unhurt: hp0 === hp1, locked: g.inputLocked(), bars: g.runner.barsOn() }; }, id); seen[k] = v;
    ok(v.clear && Math.abs(v.x) < 0.3 && Math.abs(v.y) < 0.4 && v.unhurt && v.locked && v.bars, `browser look: the ${k} is in the middle of the picture, nothing before it, and nothing touches him`, v); await page.touchscreen.tap(520, 150); ok(await until((i) => { const o = window.__preview.game._game.cues.on; return !o || o.id !== i; }, id, 30000), `browser look: a tap ends the ${k}`);
  }
  await until(() => !window.__preview.game._game.cues.on); await sleep(900); let s = await st(); ok(free(s) && (await E(() => window.__preview.game._game.flags.get('test.cue_3'))), 'browser look: the picture is his again and the mission went on', s); await shot('look_after'); const m = await walks(); ok(m > 0.5, 'browser look: the stick is his again', { walked: m });
  await failNow(); await E(() => window.__preview.game._game.retry()); await sleep(1500); s = await st(); ok(!s.showing && !s.cam, 'browser look: not shown again at the Retry', s.log);
  // a fail, and a loaded save, in the middle of a look
  for (const how of ['fail', 'load']) {
    await E((h) => { const g = window.__preview.game._game; g.placeHero(g.onGround(g.kmToF0(h)), g.state.yaw); }, home); await start('side_test_cues_look'); const mid = await until(() => { const o = window.__preview.game._game.cues.on; if (o && o.phase === 'look') { o.hold = 1e9; return true; } return false; }); await sleep(500);
    if (how === 'fail') { await failNow(); s = await st(); ok(mid && !s.showing && !s.cam && !s.bars, 'browser look: a fail in the middle of it gives the camera back', s); await E(() => window.__preview.game._game.retry()); await sleep(1500); s = await st(); ok(free(s), 'browser look: and after the Retry he is free', s); }
    else { await E(() => { window.__preview.game._game.cues.music('tension'); }); await E(() => window.__preview.ui.loadSlot('manual_01')); await sleep(2500); s = await st(); ok(mid && free(s) && !s.call && s.run === 'idle', 'browser: a save loaded in the middle of it: the camera, the mood and the stick are his', s); const w = await walks(); ok(w > 0.5, 'browser: and he walks', { walked: w }); }
  }
  // less camera movement: it stands still, behind a short dark
  await E((h) => { const P = window.__preview, g = P.game._game; g.placeHero(g.onGround(g.kmToF0(h)), g.state.yaw); P.ui.profiles.setSetting('reduce_motion', true); }, home);
  const calm = await E(() => document.body.classList.contains('calm')); await start('side_test_cues_look'); const there = await until(() => { const o = window.__preview.game._game.cues.on; if (o && o.phase === 'look') { o.hold = 1e9; return true; } return false; }), c0 = await E(() => window.__preview.game._game.camera.position.toArray()); await sleep(2500); const c1 = await E(() => { const g = window.__preview.game._game; return { p: g.camera.position.toArray(), way: !!g.cues.on.way }; }); ok(calm && there && !c1.way && Math.hypot(...c0.map((x, i) => x - c1.p[i])) < 0.02, 'browser look: with "Less motion" no glide, the camera stands still', { calm, c0, c1 });
  await E(() => { const P = window.__preview; P.game._game.runner.quit(); P.ui.profiles.setSetting('reduce_motion', false); }); await sleep(500);
}
// ---- N4: the goal line and the mark with and without the preparation
for (const prep of [false, true]) {
  await E((h) => { const g = window.__preview.game._game; g.placeHero(g.onGround(g.kmToF0(h)), g.state.yaw); }, home); await E((p) => { window.__prep = p; const g = window.__preview.game._game, s0 = g.runner.start; g.runner.start = function (id) { g.runner.start = s0; if (p) g.flags.set('test.cue_prep', true); return s0.call(this, id); }; }, prep); await start('side_test_cues_if'); await sleep(1500);
  const v = await E(() => { const g = window.__preview.game._game, q = (s) => document.querySelector(s)?.textContent || ''; return { line: q('#game-ui .g-objective'), mark: g.hud.objId, people: [...g.npcs.values()].filter((x) => x.localId === 'man').length, goals: g.runner.ctx.stage.objectives.map((o) => o.id) }; }); await shot(`if_${prep ? 'with' : 'without'}`);
  ok(prep ? /man/.test(v.line) && v.mark === 'gate' && v.people === 1 && v.goals.join() === 'gate' : /chariot/.test(v.line) && v.mark === 'road' && !v.people, `browser if: ${prep ? 'prepared: the man is there and the way to the chariot is left out' : 'not prepared: first the chariot'}`, v);
  if (prep) { await E(() => { const g = window.__preview.game._game; g.placeHero(g.onGround(g.kmToF0(g.location('loc_cue_man'))), g.state.yaw); }); ok(await until(() => !window.__preview.game._game.runner.ctx, null, 30000), 'browser if: and the mission ends'); } else await E(() => window.__preview.game._game.runner.quit());
}
// ---- N8: his hands, by touch
await sleep(1500); await E((h) => { const g = window.__preview.game._game; g.hud.failScreen(null); g.passShown = false; g.passResult = null; g.placeHero(g.onGround(g.kmToF0(h)), g.state.yaw); }, home);
for (const kind of ['hush', 'steady', 'beat']) {
  await start(`side_test_cues_${kind}`); const up = await until(() => window.__preview.game._game.cues.hands.shown); await sleep(700);
  const box = await E(() => { const b = document.querySelector('.g-hands button'); if (!b) return null; const r = b.getBoundingClientRect(), t = document.querySelector('.g-hands span').getBoundingClientRect(), hit = (e) => { const q = e.getBoundingClientRect(); return e.checkVisibility() && getComputedStyle(e).visibility !== 'hidden' && q.width > 0 && [r, t].some((a) => a.width && q.left < a.right && q.right > a.left && q.top < a.bottom && q.bottom > a.top); }; return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, right: Math.max(r.right, t.right), bottom: Math.max(r.bottom, t.bottom), over: [...document.querySelectorAll('.hc-btn.on, .hc-stick, #minimap, .g-objective, .hc-bars')].filter(hit).map((e) => e.className || e.id), says: document.querySelector('.g-hands span').textContent, top: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.g-hands') ? 'free' : 'covered' }; });
  ok(up && box && box.w >= 60 && !box.over.length && box.top === 'free' && box.bottom <= 360 && box.right <= 800 && box.says.length > 5, `browser hands ${kind}: there for the thumb, over nothing else, with one line`, box); if (!box) continue; await shot(`hands_${kind}_1`);
  // slowly, so that a slow machine's finger comes in time: the page says when, the finger is a real touch
  await E(() => { window.__preview.game._game.timeScale = 0.25; }); let down = false, pics = 0; const T0 = Date.now(), press = async (on) => { if (on === down) return; down = on; await touch(on ? 'touchStart' : 'touchEnd', box.x, box.y, 9); };
  while (Date.now() - T0 < 150000) {
    const q = await E(() => { const H = window.__preview.game._game.cues.hands, G = H.game; return { ...H.state(), end: G.end, v: G.v, vy: G.vy, mid: G.mid, left: G.left, beat: G.hits ? G.t - Math.max(0, Math.floor(G.t / G.T + 0.5)) * G.T : 0, now: G.hits ? G.hits[Math.max(0, Math.floor(G.t / G.T + 0.5))] : 0, win: G.win }; }); if (q.good >= 1) break;
    if (kind === 'hush') { await press(q.state === 'calm' && !q.end); if (q.state === 'look' && pics < 1) { pics++; await shot('hands_hush_open'); } } else if (kind === 'steady') { await press(q.v + q.vy * 0.25 < q.mid); if (q.held && pics < 1 && Math.abs(q.v - q.mid) < 0.1) { pics++; await shot('hands_steady_gold'); } } else if (q.now === null && q.beat > -0.12 && q.beat < 0.14) { await press(true); await press(false); if (pics < 1) { pics++; await shot('hands_beat_hit'); } }
    await sleep(kind === 'beat' ? 5 : 15);
  }
  await press(false); const r = await E(() => window.__preview.game._game.cues.hands.state()); ok(r.good >= 1, `browser hands ${kind}: done with a real finger`, r); await shot(`hands_${kind}_2`); await E(() => { window.__preview.game._game.timeScale = 1; });
  const w = await walks(); ok(w > 0.5, `browser hands ${kind}: he can walk meanwhile`, { walked: w }); await failNow(); let s = await st(); ok(!s.hands, `browser hands ${kind}: put away at a fail`); await E(() => window.__preview.game._game.retry()); ok(await until(() => window.__preview.game._game.cues.hands.shown, null, 20000), `browser hands ${kind}: there again after the Retry`); await E(() => window.__preview.game._game.runner.quit()); await sleep(400); s = await st(); ok(!s.hands && free(s), `browser hands ${kind}: gone with the mission`, { hands: s.hands });
}
// ---- a save made in the middle, the page opened anew
{
  await start('side_test_cues_music'); await until(() => window.__preview.game._game.cues.mood === 'chase'); await sleep(500); await E(() => window.__preview.ui.saveTo('manual_02')); await open(); await page.touchscreen.tap(400, 180); await sleep(800); await places(home); let s = await st(); ok(!s.call, 'browser: a page opened anew plays its own music', { call: s.call });
  await E(() => window.__preview.ui.loadSlot('manual_02')); await sleep(2500); s = await st(); ok(s.run === 'stage' && s.stage === 'two' && s.call === 'chase' && free(s), 'browser: the save goes on in its part, and the part calls its mood', s); await E(() => window.__preview.ui.loadSlot('manual_01')); await sleep(2500); s = await st(); ok(s.run === 'idle' && !s.call && free(s), 'browser: another save loaded: the mood is given back', s);
}
ok(!errs.length, 'no page error', errs); await browser.close(); server.close(); console.log(bad ? `MISSION CUES: ${bad} of ${n} FAILED` : `MISSION CUES: ALL ${n} PASSED`); process.exit(bad ? 1 : 0);
