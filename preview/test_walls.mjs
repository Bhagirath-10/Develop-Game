// Nobody goes through a wall (src/game/ways.js, src/game/autopilot_walk.js), in the page itself: at a walled town of the
// big land every person of the missions, the player's companions, the watch, the called horse and the test's own player
// are looked at after every step of the game against the walls and houses of land/towns.js (lay(s).solids).
//   town     the player (his own step, his own tests) goes in by a gate and through the streets with a companion and one he
//            escorts; then both and a watchman stand outside the wall and he inside; the horse is called over the wall
//   robot    the test's player: a jump into a closed yard is refused and he cannot walk in; on horseback he takes the gate
//   mission  missions of the land played to the end in both modes (WALLS_MISSIONS=id,id), the mode said in the result
//   phone    the companion and the cost on a phone's page
//   node preview/test_walls.mjs    (after npm run build)   Env: WALLS_PARTS, WALLS_MISSIONS, WALLS_MODES=shortcuts,honest,
//   WALLS_OFF=1 (as it was before: it must fail), WALLS_TOWN=<id>
// Writes preview/out/walls/report.json and the pictures; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('WALLS_PARTS', ['town', 'robot', 'mission', 'phone']);

const require = createRequire(import.meta.url);
let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'walls'); fs.mkdirSync(OUT, { recursive: true });
const SLOW = process.env.CI ? 3 : 1, PARTS = (process.env.WALLS_PARTS || 'town,robot,mission,phone').split(','), OFF = !!process.env.WALLS_OFF;
const MISSIONS = (process.env.WALLS_MISSIONS || 'ch05_fodder_at_kampilya').split(','), MODES = (process.env.WALLS_MODES || 'shortcuts').split(',');
const report = { started: new Date().toISOString(), checks: [], shots: [], missions: [] }; let failed = 0, passes = 0;
const server = await serve(Number(process.env.PORT || 0)), port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function open(name, query, opts = { viewport: { width: 1280, height: 720 } }) {
  const ctx = await browser.newContext(opts), page = await ctx.newPage(), errors = []; page.setDefaultTimeout(300000 * SLOW); page.on('pageerror', (e) => errors.push(String(e)));
  const t0 = Date.now(), E = (f, a) => page.evaluate(f, a), step = (s) => console.log(`  [${name} ${Math.round((Date.now() - t0) / 1000)} s] ${s}`);
  const check = (what, ok, d) => { report.checks.push({ part: name, what, ok: !!ok, d }); if (ok) passes++; else failed++; console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${what} ${JSON.stringify(d ?? '').slice(0, 2500)}`); };
  await page.goto(`http://127.0.0.1:${port}/?title=0&events=0&dynres=0&${query}`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 600000 * SLOW });
  const bad = await E(() => window.__preview.errors.slice()); check('the page is there with the land', !bad.length && (await E(() => !!window.__preview.land)), bad);
  // the watcher: after every step of the game, everybody against the walls (its own look, not the one of the ways)
  await E((off) => {
    const P = window.__preview, g = P.game._game, L = g.world.land, W = g.sys.ways; if (off) W.on = false; const was = new WeakMap(), cells = new Map(), done = new Set();
    const list = (s) => { done.add(s.id); for (const o of L.towns.lay(s).solids) { if (o.ring) continue; const r = o.hw + o.hd; for (let i = Math.floor((o.x - r) / 20); i <= Math.floor((o.x + r) / 20); i++) for (let j = Math.floor((o.y - r) / 20); j <= Math.floor((o.y + r) / 20); j++) { const k = s.id + i + ',' + j; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(o); } } };
    const solid = (k) => { for (const s of L.spec.settlements) { if (Math.abs(s.x - k.x) > s.size + 2 || Math.abs(s.y - k.y) > s.size + 2 || g.world.tileAt(s.x, s.y) || L.towns.builtSquare(s.x, s.y)) continue; if (!done.has(s.id)) list(s); const x = (k.x - s.x) * 1000, y = (k.y - s.y) * 1000, a = cells.get(s.id + Math.floor(x / 20) + ',' + Math.floor(y / 20)); if (!a) continue; for (const o of a) { const c = Math.cos(o.rot), n = Math.sin(o.rot), dx = x - o.x, dy = y - o.y; if (Math.abs(dx * c + dy * n) < o.hw && Math.abs(-dx * n + dy * c) < o.hd) return s.id; } } return null; };
    const T = (window.__walls = { looks: 0, faults: [], who: {}, path: {}, solid, clear() { T.looks = 0; T.faults = []; T.who = {}; T.path = {}; } });
    const look = (key, p, name) => { const k = g.f0ToKm(p), s = solid(k), o = was.get(key); T.looks++; if (o) T.path[name] = (T.path[name] || 0) + Math.hypot(p.x - o.x, p.z - o.z); T.who[name] = (T.who[name] || 0) + 1; if (o && s && !o.s && T.faults.length < 30) { const m = Math.hypot(p.x - o.x, p.z - o.z); T.faults.push(`${name} into ${s} at ${k.x.toFixed(4)},${k.y.toFixed(4)} (${m.toFixed(1)} m in one step, ${o.task || ''})`); } was.set(key, { s: !!s, x: p.x, z: p.z, task: key.task }); };
    const step0 = g.step.bind(g); g.step = (dt) => { step0(dt); for (const n of g.npcs.values()) if (!n.gone && !n.vehicle) look(n, n.pos, /^t_/.test(n.id) ? n.id : n.npcId || n.localId || n.id); for (const p of g.props.values()) if (p.escort || p.lead) look(p, p.pos, 'thing ' + (p.localId || p.id)); look(g.state, g.heroF0(), 'the player'); const m = g.c.heroControls && g.c.heroControls.mount; if (m && m.horse && !m.riding) look(m.horse, m.horse.pos.clone().sub(g.root.position), 'the horse'); };
    // the test's own hands: game steps without waiting for frames, the test's player on his feet
    P.game.autopilot({ honest: true, simPerFrame: 0.5 }); const ap = g.autopilot; ap.paused = true; ap.renderLeft = 0;      // (drawn only for the pictures: shot())
    window.__ap = ap;
    window.__go = (x, y, sim, ms, seat) => { const t0 = performance.now(), p = g.onGround(g.kmToF0({ x, y })); let t = 0; while (t < sim && performance.now() - t0 < ms) { if (ap.travel(p, seat ? 9 : 3.6, 0.1, seat ? 4 : 1.2, 'test')) return { there: true, t }; g.step(0.1); if (seat) { /* the horse is under him: mount.js */ } t += 0.1; } return { there: false, t, why: ap.why, feet: ap.feet.report() }; };
    window.__wait = (sim, ms) => { const t0 = performance.now(); let t = 0; while (t < sim && performance.now() - t0 < ms) { g.step(0.1); t += 0.1; } return t; };
  }, OFF);
  const frames = async (k) => { const f = await E(() => window.__preview.frames); await page.waitForFunction((n) => window.__preview.frames >= n, f + k, { timeout: 240000 * SLOW }); };
  const go = async (x, y) => { await E(([a, b]) => { window.__preview.teleportKm(a, b); }, [x, y]); await E(([a, b]) => window.__preview.land.ready(a, b), [x, y]); await frames(5); };
  // walk there, a little of the game's time each frame, the world made round him as he goes
  const walk = async (x, y, sim, seat = false) => { let t = 0, r = null; while (t < sim) { r = await E(([a, b, s]) => window.__go(a, b, 4, 700, s), [x, y, seat]); t += r.t; if (r.there) break; await frames(1); } return { ...r, t: Math.round(t) }; };
  const until = async (f, sim, a) => { let t = 0; for (;;) { const v = await E(f, a); if (v || t >= sim) return v ? { ...v, t: Math.round(t) } : null; t += (await E(() => window.__wait(3, 600))) + 0.01; await frames(1); } };
  const shot = async (file) => { await E(() => { const ap = window.__preview.game._game.autopilot; if (ap) ap.renderLeft = 5; }); await frames(4); const f = path.join(OUT, `${name}_${file}.png`); await page.screenshot({ path: f, timeout: 300000 }); report.shots.push(path.relative(HERE, f)); };
  // from above over a km point, looking down: the wall, the gate and who is where
  const above = async (x, y, h, file) => { await E(([a, b, up]) => { const P = window.__preview, g = P.game._game; P.setView('free'); const p = g.sceneOf(g.onGround(g.kmToF0({ x: a, y: b }))), c = g.c.camera; c.position.set(p.x, p.y + up, p.z + up * 0.55); c.lookAt(p.x, p.y, p.z); c.updateMatrixWorld(); }, [x, y, h]); await shot(file); await E(() => window.__preview.setView('follow')); };
  const walls = async (what, least = 200) => { const w = await E(() => { const T = window.__walls, r = { looks: T.looks, faults: T.faults.slice(0, 8), n: T.faults.length, who: T.who }; T.clear(); return r; }); check(`nobody into a wall: ${what}`, w.n === 0 && w.looks >= least, w); };
  // someone at a km point: what he does is given in words
  const put = (id, k, o) => E(([id, k, o]) => { const g = window.__preview.game._game; g.spawnNpc({ npcId: 'npc_x_guard', model: 'guard', localId: id, entityId: id }); const n = g.npcs.get(id); g.placeNpc(n, g.onGround(g.kmToF0(k))); Object.assign(n, o); if (o.chase) { n.watch = true; n.ai = (m, hero, dt) => { g.sys.step(m, hero, dt, 4.2, 1.6); return true; }; } return true; }, [id, k, o]);
  const drop = (...ids) => E((l) => { const g = window.__preview.game._game; for (const i of l) g.despawnNpc(i); }, ids);
  const end = async () => { check('no script error', !errors.length, errors.slice(0, 4)); await ctx.close(); };
  return { page, E, step, check, frames, go, walk, until, shot, above, walls, put, drop, end };
}
// the town of the test and its spots: two outside at different sides, one in the middle, a pair on both sides of the wall
const townOf = (P) => P.E((want) => { const g = window.__preview.game._game, L = g.world.land, W = g.sys.ways.walls, st = g.f0ToKm(g.heroF0()); const S = window.__preview.land.walledTowns().filter((t) => !want || t.id === want).sort((a, b) => Math.hypot(a.x - st.x, a.y - st.y) - Math.hypot(b.x - st.x, b.y - st.y));
  for (const t of S) { const s = L.spec.settlements.find((q) => q.id === t.id), k = t.S, dry = (p) => p && !W.wet(p.x, p.y) && L.fn.height(p.x, p.y) > 0.8, at = (dx, dy) => W.free({ x: t.x + dx, y: t.y + dy }, 1.4); const a = at(k * 0.5, -k - 0.07), b = at(-k - 0.07, k * 0.4), mid = at(0.02, 0.03), inn = at(k - 0.012, k * 0.37), out = at(k + 0.007, k * 0.37); if ([a, b, mid, inn, out].every(dry) && W.cross(out, inn, 0)) return { id: s.id, x: t.x, y: t.y, S: k, a, b, mid, inn, out }; } return null; }, process.env.WALLS_TOWN || '');
const near = (id, m) => [([i, d]) => { const g = window.__preview.game._game, n = g.npcs.get(i), h = g.heroF0(), r = Math.hypot(n.pos.x - h.x, n.pos.z - h.z); return r < d ? { d: Math.round(r * 10) / 10 } : null; }, [id, m]];

async function town(P, T) {
  P.step(`${T.id}: in by the gate with two who go with him`); await P.go(T.a.x, T.a.y); await P.E(() => window.__walls.clear());
  await P.put('t_friend', { x: T.a.x + 0.002, y: T.a.y }, { task: 'follow_player' }); await P.put('t_escort', { x: T.a.x, y: T.a.y - 0.002 }, { escort: 'x' });
  let r = await P.walk(T.mid.x, T.mid.y, 600); P.check('the player walks to the middle of the town by himself', r.there, r); const f1 = await P.until(...swap(near('t_friend', 6), 60)), f2 = await P.until(...swap(near('t_escort', 6), 60)); P.check('the companion and the escorted one are with him', !!f1 && !!f2, { f1, f2 }); await P.shot('in_the_town');
  r = await P.walk(T.b.x, T.b.y, 600); P.check('and out at the other side', r.there, r); await P.until(...swap(near('t_friend', 6), 60)); await P.walls('through the town with two companions', 3000); await P.drop('t_friend', 't_escort');
  P.step('across the wall (all in the player\'s sight: he walks every metre)'); await P.go(T.inn.x, T.inn.y); await P.E(() => { const W = window.__preview.game._game.sys.ways; W.seen = () => true; window.__walls.clear(); }); await P.put('t_friend', T.out, { task: 'follow_player' }); await P.put('t_watch', { x: T.out.x, y: T.out.y + 0.0015 }, { chase: true }); await P.above(T.inn.x, T.inn.y, 70, 'across_before');
  const c = await P.until(...swap(near('t_friend', 4), 300)); P.check('the companion comes round the wall to him', !!c, c || (await P.E(() => { const g = window.__preview.game._game, n = g.npcs.get('t_friend'); return { at: g.f0ToKm(n.pos), way: n.way, ways: g.sys.ways.state() }; }))); const gone = await P.E(([a, b]) => ({ walked_m: Math.round(window.__walls.path.t_friend || 0), straight_m: Math.round(Math.hypot(a.x - b.x, a.y - b.y) * 1000) }), [T.inn, T.out]); P.check('he went a longer way than straight through it', gone.walked_m > gone.straight_m * 2, gone); await P.above(T.inn.x, T.inn.y, 70, 'across_after'); await P.until(...swap(near('t_watch', 6), 120)); await P.walls('a companion and a watchman across the town wall', 200); await P.drop('t_friend', 't_watch'); await P.E(() => { delete window.__preview.game._game.sys.ways.seen; });
  P.step('the horse'); await P.E(async ([o]) => { const g = window.__preview.game._game, m = g.c.heroControls.mount; if (!m.horse) await m.spawnHorse(); const s = g.sceneOf(g.onGround(g.kmToF0(o))); m.horse.pos.copy(s); m.comeTo(m.horse); window.__walls.clear(); }, [T.out]);
  let h = null; for (let k = 0; k < 400 && !h; k++) { h = await P.E(() => { const g = window.__preview.game._game, m = g.c.heroControls.mount; for (let i = 0; i < 10; i++) { m.update(0.1); g.step(0.1); } return m.horse.state === 'waiting' ? { d: Math.round(m.horse.pos.distanceTo(g.state.pos) * 10) / 10 } : null; }); if (k % 5 === 0) await P.frames(1); } P.check('the called horse comes round by the gate', !!h && h.d < 4, h || (await P.E(() => { const g = window.__preview.game._game, x = g.c.heroControls.mount.horse; return { d: x.pos.distanceTo(g.state.pos), t: x.comeT, state: x.state, way: x.way }; }))); await P.shot('horse'); await P.walls('the called horse', 20);
}
const swap = ([f, a], sim) => [f, sim, a];

async function robot(P, T) {
  P.step('a closed yard'); await P.go(T.a.x, T.a.y);
  const r = await P.E(([a]) => { /* (within the town's own square: beyond it the game asks for no walls) */ const g = window.__preview.game._game, L = g.world.land, W = g.sys.ways, ap = window.__ap, s = L.spec.settlements.find((q) => q.id === a.id), lay = L.towns.lay(s), ax = (a.a.x - s.x) * 1000, ay = (a.a.y - s.y) * 1000, c = [0, 24, -24, 48, -48, 72, -72].map((d) => ({ x: ax + d, y: ay + 34 })).find((q) => W.walls.free({ x: s.x + q.x / 1000, y: s.y + q.y / 1000 }, 11) && Math.hypot(W.walls.free({ x: s.x + q.x / 1000, y: s.y + q.y / 1000 }, 11).x - s.x - q.x / 1000) < 1e-6), had = lay.solids.length;
    for (const [x, y, hw, hd] of [[0, 9, 10, 0.5], [0, -9, 10, 0.5], [9, 0, 0.5, 10], [-9, 0, 0.5, 10]]) lay.solids.push({ x: c.x + x, y: c.y + y, hw, hd, rot: 0, h: 3 }); W.walls.index = new WeakMap(); W.planner.nav.grids.clear();
    const goal = g.onGround(g.kmToF0({ x: s.x + c.x / 1000, y: s.y + c.y / 1000 })), in0 = () => { const k = g.f0ToKm(g.heroF0()); return Math.abs((k.x - s.x) * 1000 - c.x) < 9 && Math.abs((k.y - s.y) * 1000 - c.y) < 9; }; ap.opts.honest = false; const before = g.heroF0(); ap.jump(goal.clone()); const jumped = g.heroF0().distanceTo(before) > 2, refused = ap.feet.report().refused.length; let d = 1e9;
    for (let i = 0; i < 900; i++) { ap.travel(goal, 3.6, 0.1, 0.5, 'yard'); g.step(0.1); d = Math.min(d, g.heroF0().distanceTo(goal)); if (in0()) break; } const got = in0(); lay.solids.length = had; W.walls.index = new WeakMap(); W.planner.nav.grids.clear(); ap.feet.known.clear(); ap.feet.way = null; const mode = ap.report().mode; ap.opts.honest = true; return { jumped, refused, got, nearest_m: Math.round(d * 10) / 10, mode, honest: ap.report().mode }; }, [T]);
  P.check('a jump into a closed yard is refused and written down', !r.jumped && r.refused > 0, r); P.check('and he cannot walk into it', !r.got && r.nearest_m > 5, r); P.check('the result says the mode', r.mode === 'shortcuts' && r.honest === 'honest', r); await P.E(() => window.__walls.clear());
  P.step('on horseback'); await P.go(T.a.x, T.a.y); await P.E(async () => { const g = window.__preview.game._game, m = g.c.heroControls.mount; if (!m.horse) await m.spawnHorse(); m.horse.pos.copy(g.state.pos); m.horse.state = 'waiting'; m.riding = true; m.horse.state = 'ridden'; m.gait = 0; window.__ap.on = true; });
  const q = await P.walk(T.mid.x, T.mid.y, 400, true); P.check('on horseback in by the gate, by the horse\'s own tests', q.there, q); await P.shot('on_horseback'); await P.E(() => { const m = window.__preview.game._game.c.heroControls.mount; m.dismount(true); }); await P.walls('on horseback', 100);
}

// who stands where and why (a mission that did not end): in the page
const STANDS = () => {
  const g = window.__preview.game._game, W = g.sys.ways, ap = g.autopilot, F = ap.feet, r = (v) => Math.round(v * 10) / 10, k = (v) => { const q = g.f0ToKm(v); return [+q.x.toFixed(4), +q.y.toFixed(4)]; }, h = g.heroF0(), m = g.c.heroControls.mount, x = F.seat, b = F.way && F.way.pts && F.way.pts[0];
  const wall = (p, q) => { const o = g.sceneOf(p), d = o.clone().set(q.x - p.x, 0, q.z - p.z), l = d.length() || 1; d.divideScalar(l); return { m: r(l), wall: !!g.c.wallAhead(o, d, 0.4), clear: W.clear(p, g.onGround(p.clone().set(q.x, 0, q.z)), 0.2) }; };
  const who = [...g.npcs.values(), ...g.props.values()].filter((n) => !n.gone && (n.lead || n.escort || n.task)).slice(0, 6).map((n) => { const w = n.way, q = w && w.path && w.path[0]; return { id: n.npcId || n.localId || n.id, at: k(n.pos), from_him: r(Math.hypot(n.pos.x - h.x, n.pos.z - h.z)), task: n.task, esc: n.escort, goal: n.lead && n.lead.goal, floor: g.world.heightAt(g.sceneOf(n.pos), false) !== null, to_hero: wall(n.pos, h), way: w && { none: w.none, straight: w.straight, left: w.path && w.path.length, at: w.at, asked: w.asked, swim: w.swim, fails: w.fails, aside: r(w.aside || 0), next: q && k({ x: q.x, y: 0, z: q.z }), next_is: q && wall(n.pos, q), anchor: w.anchor && { t: r(w.anchor.t), k: w.anchor.k } } }; });
  return { hero: k(h), blocked: g.state.blocked, vehicle: g.sys.vehicle, seat: x && { yaw: r(x.yaw), speed: r(x.speed), gait: m.gait, riding: m.riding, driving: m.driving, from_him: r(x.pos.distanceTo(g.state.pos)) }, feet: { stuck: F.stuck && { t: r(F.stuck.t), k: F.stuck.k }, why: F.way && F.way.why, left: F.way && F.way.pts && F.way.pts.length, next: b && k(b), next_is: b && wall(h, b), to: F.way && k(F.way.to) }, noWay: W.noWay.slice(-3), who };
};
async function mission(id, mode) {
  const P = await open(`${id} ${mode}`, `q=low&mission=${id}`); await P.E((m) => { const g = window.__preview.game._game, ap = window.__ap; ap.configure({ honest: m === 'honest', simPerFrame: 2, realMsPerFrame: 250, on: true }); ap.paused = false; g.autopilot = ap; window.__walls.clear(); }, mode);
  const t0 = Date.now(), LIMIT = Number(process.env.WALLS_LIMIT_S || 240) * SLOW; let s = null, at = ''; for (;;) { s = await P.E(() => window.__preview.game.autopilot().status()); if (s.stage !== at) { at = s.stage; P.step(`${at} (${s.simSeconds} s of play)`); } if (['passed', 'failed', 'softlock'].includes(s.status) || Date.now() - t0 > LIMIT * 1000) break; await new Promise((r) => setTimeout(r, 1500)); }
  const line = { id, mode: s.mode, status: s.status, stage: s.stage, why: s.why, play_s: s.simSeconds, fails: s.fails, jumps: s.jumps, ways: s.ways, skippedKm: s.skippedKm }; if (s.status !== 'passed') line.people = await P.E(STANDS); report.missions.push(line); P.check(`${id} played to its end (${mode})`, s.status === 'passed', line); P.check('the result says the mode', s.mode === mode, s.mode); await P.shot('end'); await P.walls(`${id} (${mode})`); await P.end();
}

try {
  if (PARTS.includes('town') || PARTS.includes('robot')) { const P = await open('desktop', 'q=low'), T = await townOf(P); P.check('a walled town of the land to test in', !!T, T && { id: T.id, S: T.S }); if (T) { if (PARTS.includes('town')) await town(P, T); if (PARTS.includes('robot')) await robot(P, T); } await P.end(); }
  if (PARTS.includes('mission')) for (const id of MISSIONS) for (const m of MODES) await mission(id, m);
  if (PARTS.includes('phone')) {
    const P = await open('phone', 'q=low&phone=1', playwright.devices['Pixel 7 landscape']), T = await townOf(P); await P.go(T.inn.x, T.inn.y); await P.E(() => window.__walls.clear()); for (let i = 0; i < 6; i++) await P.put('t_' + i, { x: T.out.x, y: T.out.y + i * 0.0012 }, i % 2 ? { chase: true } : { task: 'follow_player' });
    const c = await P.until(...swap(near('t_0', 4), 300)); P.check('phone: the companion comes round', !!c, c); const k = await P.E(() => { const g = window.__preview.game._game, W = g.sys.ways; let t = 0, n = 0, worst = 0; for (let i = 0; i < 400; i++) { const a = performance.now(); g.autopilot.on = false; W.tick(0.033); const h = g.heroF0(); for (const p of g.npcs.values()) if (/^t_/.test(p.id)) g.sys.npcTask(p, h, 0.033); const d = performance.now() - a; t += d; worst = Math.max(worst, d); n++; } g.autopilot.on = true; return { mean_ms: Math.round(t / n * 1000) / 1000, worst_ms: Math.round(worst * 10) / 10 }; }); P.check('phone: six people\'s ways cost little a frame', k.mean_ms < 1.5, k); await P.walls('phone', 300); await P.shot('round'); await P.end();
  }
} catch (e) { failed++; console.log('FAIL the test itself ' + (e && e.stack || e)); }
report.passes = passes; report.failed = failed; fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1)); await browser.close(); server.close(); console.log(failed ? `FAILED ${failed} (${passes} passed)` : `PASSED ${passes}`); process.exit(failed ? 1 : 0);
