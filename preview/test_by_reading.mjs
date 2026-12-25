// The bugs of open-world games that doc 21 called "safe, by reading": each of these a rule can prove without a browser.  The real
// runner (stage_walk.mjs) over all missions, the missions' files, and the game's own numbers.
//   node preview/test_by_reading.mjs
import './cpu_clock.mjs';
import fs from 'node:fs'; import path from 'node:path'; import { walk, HERE } from './stage_walk.mjs'; import { code, worldOf, madeTile } from './doc21_world.mjs'; import { HI } from './src/game/text.js';
const src = (f) => fs.readFileSync(path.join(HERE, 'src', f), 'utf8'), dirM = path.join(HERE, '../game/missions'), all = fs.readdirSync(dirM).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(dirM, f), 'utf8')));
let n = 0, bad = 0; const check = (id, ok, what, d) => { n++; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${id}: ${what}${ok ? '' : ' ' + JSON.stringify(d).slice(0, 900)}`); };
const files = (d) => fs.readdirSync(path.join(HERE, 'src', d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : /\.js$/.test(e.name) ? [path.join(d, e.name)] : []));

// ---- D2, D4, D5, D10: in every stage of every mission: another mission cannot be started or taken; he can try the part again from
// the pause menu; after it nobody and nothing stands there twice; and a reason is said in both languages
{ let stages = 0, tries = 0; const second = [], stuck = [], twice = [], seen = new Set();
  const { missions } = walk({ onStage: ({ m, s, W, ctx }) => { const R = W.runner, other = 'test_other'; stages++; R.missions[other] = { ...R.missions[m.id], id: other };
    if (R.start(other) !== false || R.start(m.id) !== false || R.ctx !== ctx || R.ctx.def.id !== m.id) second.push(`${m.id}/${s.id}`); delete R.missions[other];
    if (!s.checkpoint || seen.has(m.id + s.id) || ctx.stageId !== s.id) return; seen.add(m.id + s.id); tries++;
    // (who is there, by name and by the mission's own name for him)
    const who = () => { const c = {}; for (const t of W.things.values()) { const k = t.localId || t.npcId; if (k) c[k] = (c[k] || 0) + 1; } return c; }, a = who(), hero = { ...W.hero };
    R.failMission('stuck', 'x', false); if (R.state !== 'failed') { stuck.push(`${m.id}/${s.id}: the part does not end`); return; }
    if (R.start(m.id) !== false) second.push(`${m.id}/${s.id}, on the fail card`);
    let first = null; W.bus.on('StageStarted', (e) => { first ??= e.stageId; });          // (a part whose goal is done where he stands goes on at once)
    if (R.retry() !== true || R.state !== 'stage' || first !== (((m.retry || {}).from) === 'start' ? m.start_stage : s.id)) { stuck.push(`${m.id}/${s.id}: ${R.state} ${first}`); return; } W.hero = hero;
    for (let i = 0; i < 20 && R.phase === 'entering'; i++) { W.tick(0.1); W.quiet(); } W.tick(0.5); W.quiet(); const b = who(); for (const k of Object.keys(b)) if (b[k] > (a[k] || 0) && b[k] > 1) twice.push(`${m.id}/${s.id} ${k}: ${a[k] || 0}, then ${b[k]}`); },
  });
  check('D4', stages > 900 && !second.length, `while a mission runs no other and not the same one starts (${missions} missions, ${stages} stages, also on the fail card)`, second.slice(0, 8));
  check('D2', tries > 400 && !stuck.length, `every checkpoint can be tried again (${tries})`, stuck.slice(0, 8)); check('D5', !twice.length, `after it nobody stands there twice (${tries} times)`, twice.slice(0, 12));
  check('D2', /failMission\('stuck'/.test(src('game/progress_ui.js')), 'the pause menu ends the part, and its card has Retry', 0); }
{ const none = [], says = (t) => t && typeof t.en === 'string' && t.en.trim() && (t.hi || HI[t.key] || '').trim(); let c = 0;
  for (const m of all) { for (const [w, f] of [...(m.global_fail || []).map((f) => ['whole', f]), ...m.stages.flatMap((s) => (s.fail || []).map((f) => [s.id, f]))]) { c++; if (!says(f.reason)) none.push(`${m.id}/${w}/${f.id}`); }
    for (const s of m.stages) { for (const o of s.objectives || []) if (!says(o.hud)) none.push(`${m.id}/${s.id}/${o.id}: no words for the goal, so none when it is lost`); if (s.next === 'fail' || JSON.stringify(s.branches || s.next || '').includes('"fail"')) none.push(`${m.id}/${s.id}: goes on to "fail": only "You failed."`); } }
  check('D10', c > 200 && !none.length, `every way to fail says why, in English and in Hindi (${c})`, none.slice(0, 10)); }
// ---- D6: how much is lost with one mistake: the goals between two checkpoints
{ const long = [], S = new Map(), CONTEST = 'side_act_archery_contest';          // (a contest is shot anew from its first arrow; only who hurts somebody or walks away fails it)
  for (const m of all) { const by = new Map(m.stages.map((s) => [s.id, s])); let most = 0; if ((m.retry || {}).from === 'start') { most = m.stages.flatMap((s) => s.objectives || []).filter((o) => !o.optional).length; S.set(m.id, 'its start (retry from start)'); } else for (const s of m.stages) if (s.checkpoint || s.id === m.start_stage) { let k = 0, at = s; const seen = new Set(); while (at && !seen.has(at.id) && (at === s || !at.checkpoint)) { seen.add(at.id); k += (at.objectives || []).filter((o) => !o.optional).length; at = by.get(typeof at.next === 'string' ? at.next : (at.branches && at.branches[0] && (at.branches[0].next || at.branches[0].stage)) || ''); } if (k > most) { most = k; S.set(m.id, s.id); } } if (most > 6 && m.id !== CONTEST) long.push(`${m.id} from ${S.get(m.id)}: ${most} goals`); }
  check('D6', !long.length, 'never more than 6 goals are to be done again after one mistake', long); }
// ---- D11: a hard part may be left out after some fails; who has none is named
{ const no = all.filter((m) => !(m.retry && m.retry.skip_after_fails > 0)), late = all.filter((m) => m.retry && m.retry.skip_after_fails > 3).map((m) => m.id), LEAVE = src('game/progress_ui.js').match(/const LEAVE = new Set\(\[([^\]]+)\]\)/)[1], held = no.filter((m) => !LEAVE.includes(`'${m.kind}'`)).map((m) => `${m.id} (${m.kind})`);
  check('D11', !late.length && !held.length, `a part may be left out after at most 3 fails, or the work can be left (${no.length} pieces of side work)`, { late, held }); }
// ---- B2, D12: only the hero's blows (and the warrior he drives for) take anybody's strength; nobody's life hangs on a friend
{ const by = [], hp = []; for (const f of files('game')) { const t = src(f); for (const l of t.split('\n')) { const c = l.replace(/\/\/ .*$/, ''); for (const m of c.matchAll(/\.damage\(([^()]*(?:\([^()]*\))?[^()]*)\)/g)) { const a = m[1].split(',').map((x) => x.trim()); if (a[2] !== 'true') by.push(`${f}: ${m[0]}`); } if (/[a-z\]]\.hp -= /.test(c)) hp.push(f); } }
  check('B2', by.length === 1 && /rathin\.js/.test(by[0]), "every blow that hurts a person is the hero's own; the one other is the warrior on the chariot he drives", by);
  check('B2', [...new Set(hp)].sort().join() === 'game/player/melee.js,game/systems.js,game/wild_mind.js', 'strength is taken in three places only: such a blow, a practice bout, a wild beast', hp);
  const T = src('game/player/tactics.js'), M = src('game/player/melee.js'); check('B2', !/damage\([^)]*friend|npcHurtsNpc/.test(T + M), 'no foe has a blow for a friend', 0); }
// ---- E1: no letter in a fight, a chase, a talk, a choice; F5: the watch is slower than he runs
{ const M = await code(), P = Object.create(M.Patra.prototype), foe = { pos: (o) => o.set(5, 0, 0) }, base = () => { const h = { melee: { lock: null, foes: () => [] }, bow: { aiming: false, focus: false }, state: { pos: new M.THREE.Vector3() }, c: { ui: { mode: 'play' } } }; return h; }, g = () => ({ heat: { level: 0 } }), ask = (f) => { const h = base(), G = g(); f(h, G); P.h = h; Object.defineProperty(P, 'g', { value: G, configurable: true }); return P.quiet(); };
  const r = { calm: ask(() => {}), locked: ask((h) => { h.melee.lock = {}; }), foe: ask((h) => { h.melee.foes = () => [foe]; }), aims: ask((h) => { h.bow.aiming = true; }), watch: ask((h, G) => { G.heat.level = 2; }), scene: ask((h, G) => { G.cine = {}; }), choice: ask((h, G) => { G.choice = {}; }), failed: ask((h, G) => { G.failInfo = {}; }), job: ask((h, G) => { G.jobs = { run: {} }; }), menu: ask((h) => { h.c.ui.mode = 'menu'; }) };
  check('E1', r.calm === true && Object.entries(r).every(([k, v]) => k === 'calm' || v === false), 'a letter comes in calm only: not with a foe near, nor in a scene, a choice, a job, on the fail card or with the watch after him', r); }
{ const heat = src('game/player/heat.js'), L = heat.match(/speed: \(L\) => ([\d.]+) \+ ([\d.]+) \* L/), max = Number((heat.match(/count: \[([\d, ]+)\]/) || [, ''])[1].split(',').length - 1), top = Number(L[1]) + Number(L[2]) * max, run = Number(src('game/player/moves.js').match(/sprint: ([\d.]+) \}/)[1]);
  check('F5', max === 5 && top < run * 0.8, `the fastest watchman runs ${top.toFixed(1)} m a second, he runs ${run}`, { top, run }); }
// ---- O3: what stands in view when he gallops: the pieces round him are asked for long before he is there
{ const main = src('main.js'), ring = /Math\.abs\(t\.x - Math\.floor\(x\)\) > 1 \|\| Math\.abs\(t\.y - Math\.floor\(y\)\) > 1\) return false/.test(main), v = Number((src('game/player/mount.js').match(/HORSE_SPEED = \[([^\]]+)\]/) || [, '0'])[1].split(',').at(-1)), pad = Number((main.match(/tileKm\(t, x, y\) < \(v \+ (\d+)\) \/ 1000/) || [])[1]);
  const view = Object.entries(src('render/quality.js').match(/viewDist: \d+/g) || []).map(([, x]) => Number(x.split(' ')[1])).filter(Boolean), least = Math.min(...view); check('O3', ring && v > 8 && pad / v > 10, `a piece of the map is asked for ${pad} m before it comes into view (${view.join(', ')} m): ${Math.round(pad / v)} s at a gallop of ${v} m a second`, { ring, v, pad, view, least }); }
// ---- A4: whatever height his feet have (thrown up, or by a fault under the earth), the floor he gets is never under the ground; J2: he gets
// on at a run; J7: a cart and a rider who come at him stop before him, and go on when he is away
{ const M = await code(), V = (x, y, z) => new M.THREE.Vector3(x, y, z), W = worldOf(M, [madeTile(M, 8, 9, (e, n) => 6 * Math.sin(e / 40) + 5 * Math.cos(n / 55), [[500, 500, 8, 8, -8, 14]])], { x: 8.5, y: 9.5 }), N = M.main.near({ world: W });
  let looks = 0, under = 0, none = 0; for (let e = -450; e <= 450; e += 13) for (let n = -450; n <= 450; n += 17) { const g = W.heightAt(V(e, 0, n), false); for (const up of [-40, -3, -0.7, 0, 0.7, 5, 60]) { looks++; const f = N.floorAt(V(e, g + up, n), g + up); if (f === null) none++; else if (f < g - 0.05) under++; } }
  check('A4', looks > 20000 && !under && !none, `the floor under him is never lower than the ground, wherever his feet are (${looks} looks, 40 m under to 60 m over it)`, { under, none });
  const S = { pos: V(0, 0, 0), yaw: 0, camYaw: 0, speed: 6.6 }, H = { state: S, weapons: { refresh() {} }, melee: { unlock() {} }, sound() {} }, m = Object.assign(Object.create(M.Mount.prototype), { h: H, horse: { pos: V(2, 0, 0), yaw: 0, state: 'waiting', speed: 0 }, riding: false, log: [] });
  const on = m.horseNear(3) && m.mount(), ctx = src('game/player/hero.js').match(/\n  contextAction\(\) \{[\s\S]*?\n  \}/)[0]; check('J2', on === true && m.riding && !/\.speed/.test(ctx), 'he gets on his horse while he runs 6.6 m a second, and the button does not ask how fast he is', { on });
  const worst = {}; for (const kind of ['cart', 'horse']) for (let side = -2.4; side <= 2.4; side += 0.3) for (const from of [6, 10, 20]) { const st = { pos: V(side, 0, from) }, h = { state: st, wallAhead: () => null, treeAt: () => null, moves: { waterDepth: () => 0 }, world: { heightAt: () => 0 } }, x = { pos: V(0, 0, 0), yaw: 0, speed: kind === 'cart' ? 1 : 1.7 }, R = { kind, x, wallT: 0, owner: null, route: { a: V(0, 0, -60), b: V(0, 0, 200), toB: true } }, r = Object.assign(Object.create(M.Rides.prototype), { h, t: 0 });
    // (what of them is nearest to him: the beast's head 1.4 m before a rider, the team's before a cart)
    let near = 99; for (let i = 0; i < 600; i++) { r.t += 0.05; r.travel(R, 0.05); const front = kind === 'cart' ? 3.9 : 1.4, dz = st.pos.z - x.pos.z; near = Math.min(near, Math.hypot(st.pos.x - x.pos.x, Math.max(0, dz - front))); }
    const stands = x.speed < 0.05, at = x.pos.z; st.pos.set(80, 0, 0); for (let i = 0; i < 100; i++) { r.t += 0.05; r.travel(R, 0.05); } const w = worst[kind] ||= { near: 99, runs: 0, over: 0, stuck: 0 }; w.runs++; if (near < 0.45) w.over++; w.near = Math.min(w.near, near); if (x.pos.z < at + 2) w.stuck++; }
  check('J7', Object.values(worst).every((w) => w.runs > 40 && !w.over && !w.stuck), `a cart and a rider who come at him stop in time and go on after him (${JSON.stringify(worst)})`, worst); }
console.log(bad ? `FAILED: ${bad} of ${n}` : `PASSED: ${n} checks`); process.exit(bad ? 1 : 0);
