// What happens to a player who only stands there?  Every timed goal "defend" and "survive" of every mission: the robot brings him
// to its place, then it does nothing at all, the goal's own time runs, and it is written down when something happens to him or
// near him: a foe within 8 m or a blow, a spoken line, somebody who comes at him or past him, a beast, a burning spot, a ring to
// stand in, a crowd that pushes.  This is a measurement, no judgement: it prints one line  idle {...}  for each goal.
//   node preview/test_idle_goals.mjs     PART=1/4: every fourth goal     GOALS=<mission>/<stage>/<goal>;...     TYPES=defend,survive,wait
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), DIR = path.join(HERE, '../game/missions'), TYPES = (process.env.TYPES || 'defend,survive').split(','), ONLY = (process.env.GOALS || '').split(/[;,]/).filter(Boolean);
const PICS = (process.env.PICS === 'foe' ? '' : process.env.PICS || '').split(',').filter(Boolean).map(Number), FOE = process.env.PICS === 'foe', OUT = path.join(HERE, 'out/idle_goals'); if (PICS.length || FOE) fs.mkdirSync(OUT, { recursive: true });          // (PICS=10,20,40: a picture so many seconds after the goal began)
const next = (S, n) => (Array.isArray(n) ? n : [n]).map((x) => (x && x.goto) || x).filter((x) => S.has(x));
const wayTo = (m, st) => { const S = new Map(m.stages.map((x) => [x.id, x])), from = new Map([[m.start_stage || m.stages[0].id, null]]); for (const id of from.keys()) for (const t of next(S, S.get(id).next)) if (!from.has(t)) from.set(t, id); const way = []; for (let id = from.get(st); id; id = from.get(id)) way.unshift(id); return way; };
if (!process.env.PART && !ONLY.length && !process.env.LIST) { console.log('a measurement, not a check: PASSED without looking (give PART=1/4 or GOALS=...)'); process.exit(0); }
let list = [];
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json')).sort()) {
  const m = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), T = new Map(); for (const s of m.stages) for (const a of [...(s.on_enter || []), ...(s.on_exit || [])]) if (a.do === 'start_timer') T.set(a.timer, a.seconds);
  for (const s of m.stages) for (const o of s.objectives || []) { const p = o.params || {}, sec = Number(p.seconds || o.time_limit_s || T.get(p.until_timer) || T.get(p.until) || 0); if (!TYPES.includes(o.type) || o.optional || !sec) continue;
    const at = `${m.id}/${s.id}/${o.id}`; if (ONLY.length && !ONLY.some((x) => at === x || at.startsWith(x + '/'))) continue;
    // (where he is when it begins: the goal's own place, else another one's of the stage, else where the stage before ended)
    const way = wayTo(m, s.id), places = [s, ...way.slice().reverse().map((id) => m.stages.find((x) => x.id === id))].map((x) => (x.objectives || []).filter((q) => !q.optional).map((q) => q.location).filter(Boolean)), place = o.location || places[0][0] || (places.slice(1).find((l) => l.length) || []).pop() || (m.trigger && m.trigger.location) || m.giver.location;
    list.push({ at, m: m.id, chapter: m.chapter, side: /_k$/.test(m.id) ? 'kaurava' : /_p$/.test(m.id) ? 'pandava' : null, stage: s.id, goal: o.id, type: o.type, sec, place, r: o.radius_m || null, way, text: (o.hud || {}).en, params: Object.keys(p).filter((k) => k !== 'seconds'), fails: (s.fail || []).map((x) => x.id), flags: Object.entries(p).filter(([k]) => /_(flag|counter)$|^count_/.test(k)).map(([, v]) => (typeof v === 'string' ? v : JSON.stringify(v))) }); }
}
const [part, of] = (process.env.PART || '1/1').split('/').map(Number), all = list.length;
// (whole missions stay together: one page for all the goals of a mission)
const load = Array(of).fill(0), mine = new Map(); for (const m of [...new Set(list.map((x) => x.m))]) { const w = 40 + list.filter((x) => x.m === m).reduce((s, x) => s + 30 + x.sec, 0), i = load.indexOf(Math.min(...load)); load[i] += w; mine.set(m, i + 1); }
list = list.filter((x) => mine.get(x.m) === part); console.log(`${list.length} of ${all} timed goals, part ${part} of ${of}`); if (!list.length) { console.log('FAILED: nothing to look at'); process.exit(1); }
if (process.env.LIST) { for (const x of list) console.log(`${x.at} ${x.sec} s`); process.exit(0); }
if (process.env.DODGE === 'both') list = list.flatMap((x) => [x, { ...x, dodge: true }]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), server = await serve(0), port = server.address().port, browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let page = null, ctx = null, open = null, bad = 0; const t00 = Date.now();
async function pageFor(m, chapter, side) {
  if (open === m) return; if (ctx) await ctx.close().catch(() => {}); ctx = await browser.newContext({ viewport: PICS.length || FOE ? { width: 844, height: 390 } : { width: 640, height: 300 }, hasTouch: true }); page = await ctx.newPage(); page.setDefaultTimeout(120000);
  await page.goto(`http://127.0.0.1:${port}/?q=low&mission=${m}`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && window.__preview.game && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 240000 });
  await page.evaluate(({ chapter, side }) => { const W = window.__preview, g = W.game._game; g.progress.chapter = Number(chapter) || g.progress.chapter; if (side) g.flags.set('dharma.side', side);
    W.game.autopilot({ simPerFrame: 2, realMsPerFrame: 220, stuckSimS: 1e9, retries: 0 });
    g.autopilot.paused = true; const ap = g.autopilot, robot = ap.decide.bind(ap); window.__robot = robot; ap.decide = () => {};
    const D = window.__idle = { on: null };
    const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    ap.decide = (dt) => {
      const J = D.on, r = g.runner, S0 = g.sys; if (!J) return; g.sys.hpFloor = 1; J.t += dt; if (J.end) return;
      const o = r.tracker && (r.tracker.active || []).find((x) => x.def.id === J.goal), here = r.ctx && r.ctx.stageId === J.stage, conv = r.dialogue.cur && r.dialogue.cur.conv;
      // before it begins: the robot does what it takes (a scene is stepped over, a talk is heard, he is at the place)
      if (!J.since) {
        if (g.failInfo) { J.end = 'failed before it began: ' + (g.failInfo.reason || ''); return; }
        if (!here && J.seen) { J.end = 'the stage was over before it began'; return; } if (!here) return; J.seen = true;
        const km = J.place && r.ctx.resolveLocation(J.place), far = km ? flat(g.kmToF0(km), g.heroF0()) : 0, r0 = Math.max(4, (J.r || 10) * 0.8);
        if (o && o.state === 'active' && !g.cine && !g.sys.dark && !(conv && conv.kind === 'cutscene') && !g.choice && far <= Math.max(r0, 12)) { J.since = J.t; J.last = J.t; J.held = o.held || o.counted || 0; J.hp = g.sys.heroHp = 100; J.seat = g.c.heroControls.mount.driving ? 'chariot' : g.c.heroControls.mount.riding ? 'horse' : g.sys.boat && g.sys.boat.aboard ? 'boat' : 'foot'; { const W0 = o.def.target ? S0.entities(o.def.target) : [], all = [...g.npcs.values(), ...g.props.values()].filter((n) => !n.gone && n.pos), dist = (n) => Math.round(flat(n.pos, g.heroF0())); J.ward = o.def.target ? (W0.length ? `${o.def.target} ${Math.min(...W0.map(dist))} m` : `${o.def.target} is not there`) : null;          // (what stands round him as it begins: story people and things)
            J.round = all.filter((n) => (n.localId || n.entityId) && dist(n) < 2000).sort((a, b) => dist(a) - dist(b)).slice(0, 12).map((n) => `${n.localId || n.id} ${dist(n)}`); } J.beside = r.tracker.active.filter((x) => x.state === 'active' && x !== o && !x.def.optional).map((x) => `${x.def.type}:${x.def.id}`); return; }
        if (o && o.state !== 'active' && o.state !== 'waiting' && o.state !== undefined && r.ctx.doneObjectives.has(J.goal)) { J.end = 'done before he stood there'; return; }
        ap.opts.honest = !!(conv && conv.kind !== 'cutscene'); if (J.t > 240) { J.end = `never began (${ap.why})`; return; } robot(dt); return;
      }
      // it runs: he does nothing at all
      const say = (kind, what, long) => { const gap = J.t - J.last; if (J.first === undefined) { J.first = J.t - J.since; } if (gap > J.gap) { J.gap = gap; J.gapAt = [J.last - J.since, J.t - J.since]; } J.last = J.t; const k = what ? `${kind} ${what}` : kind; J.what[k] = (J.what[k] || 0) + (long || dt); };
      if (g.failInfo) { J.lost = Math.round(J.t - J.since); J.end = 'lost: ' + (g.failInfo.failId || g.failInfo.reason); }
      else if (!here || !o || o.state !== 'active') J.end = here && !r.ctx.doneObjectives.has(J.goal) ? 'ended ' + (o ? o.state : 'gone') : 'done';
      else if (J.t - J.since > Math.max(60, 2.5 * J.sec)) J.end = `still open after ${Math.round(J.t - J.since)} s`;
      if (J.end) { const gap = J.t - J.last; if (gap > J.gap) { J.gap = gap; J.gapAt = [J.last - J.since, J.t - J.since]; } J.len = J.t - J.since; return; }
      if (g.choice) { say('question'); ap.answerChoice(); return; }
      if (r.dialogue.current && !r.dialogue.paused) say('talk', r.dialogue.current);
      const S = g.sys, me = g.heroF0();
      if (S.mg && !S.mgHidden) say('small game'); if (S.rings.on && S.rings.on.list.length) say('ring', S.rings.on.kind); if (S.crowdPress.on) say('crowd', S.crowdPress.on.kind); if (S.dangers.front) say('fire front'); if (S.dangers.falls && S.dangers.falls.list && S.dangers.falls.list.length) say('falling beam');
      if (S.heroHp < J.hp - 0.5) { say('blow'); J.blows++; if (S.heroHp <= 1.5 && !J.dead) J.dead = Math.round(J.t - J.since); } if (S.heroHp <= 1.5) S.heroHp = 100; J.hp = S.heroHp;
      // PICS=foe: he looks at the one who comes; a picture as he is on his way, as he is there, and as he turns back.   DODGE=1: he only steps aside
      const mine = [...g.npcs.values()].filter((n) => n.cameFor === J.stage && !n.gone && !n.down).sort((a, b) => flat(a.pos, me) - flat(b.pos, me))[0];
      if (mine && J.pics) { const d = flat(mine.pos, me), C = mine.comes, n = mine.charges ? `${mine.charges.left}_more_` : '', k = C && C.back ? (C.t > 1.6 && 'turned') : d < 5.5 ? 'there' : C && d < 16 ? '15_m' : C && d < 31 ? '30_m' : C && C.t > 1.5 && d < 75 ? 'on_the_way' : null; J.tried = J.tried || {}; if (k && !J.tried[n + k]) { J.tried[n + k] = 1; J.moment = n + k; J.beast = /elephant/.test(mine.model || ''); ap.paused = true; } g.state.camYaw = Math.atan2(mine.pos.x - me.x, mine.pos.z - me.z); if (!J.dodge) g.state.yaw = g.state.camYaw; }
      // PICS=8,20: a picture so many seconds after it began, the camera on the nearest of those who press or run past, else as it stands
      if (J.secs && J.secs.length && J.t - J.since >= J.secs[0]) { const p = [...g.npcs.values()].filter((n) => n.pr && n.pos).sort((a, b) => flat(a.pos, me) - flat(b.pos, me))[0]; if (p) g.state.camYaw = g.state.yaw = Math.atan2(p.pos.x - me.x, p.pos.z - me.z); J.moment = `at_${J.secs.shift()}_s`; ap.paused = true; }
      if (J.dodge) { const near = S.foes().filter((n) => n.tac && !(n.comes && n.comes.back)).sort((a, b) => flat(a.pos, me) - flat(b.pos, me))[0], d = near ? flat(near.pos, me) : 99; if (d < 7) { const a = Math.atan2(me.x - near.pos.x, me.z - near.pos.z) + (J.side = J.side || 1) * 1.2, p = me.clone(); p.x += Math.sin(a) * 5; p.z += Math.cos(a) * 5; ap.travel(p, 3.6, dt, 0.5, 'he steps aside'); } }
      if ((J.look = (J.look || 0) + dt) < 0.3) return; const step = J.look; J.look = 0;
      const wards = o.def.target ? S.entities(o.def.target) : [];
      for (const n of g.npcs.values()) { if (n.gone || !n.pos) continue; const was = J.pos.get(n.id); J.pos.set(n.id, { x: n.pos.x, z: n.pos.z, hp: n.hp }); if (n.down || n.dead) continue; const d = flat(n.pos, me), v = was ? flat(n.pos, was) / step : 0, name = n.localId || n.npcId || n.id;
        if (was && was.hp !== undefined && n.hp < was.hp - 0.5 && wards.includes(n)) say('ward struck', name, step);
        const foe = n.task === 'fight_player' || (n.tac && n.hostileFor), mate = !foe && (n.task === 'follow_player' || n.escort);
        const dw = wards.length ? Math.min(...wards.filter((w) => w !== n && w.pos).map((w) => flat(w.pos, n.pos)), 1e9) : 1e9;
        if (foe && (d < 8 || dw < 6)) say('foe', name, step); else if (!mate && v > 0.4 && v < 12 && d < 8) { if (n.ai || n.extraFor || n.hostileFor) say('comes', name, step); else say(n.animalId ? 'beast' : 'passes', name, step); }
        if (foe) J.foe = Math.min(J.foe, d); }
    }; ap.paused = false;
  }, { chapter, side }); open = m;
}
async function picture(name) {
  await page.waitForFunction(() => { const G = window.__preview.game._game, k = G.f0ToKm(G.heroF0()); return !G.sys.builtTile(k) || G.world.tileAt(k.x, k.y); }, null, { timeout: 60000 }).catch(() => {});
  await page.waitForFunction(() => window.__preview.game.autopilot().peek((g) => [...g.npcs.values()].every((n) => n.gone || n.loaded || Math.hypot(n.pos.x - g.heroF0().x, n.pos.z - g.heroF0().z) > 95)), null, { timeout: 30000 }).catch(() => {});
  const draw = async (n) => { await page.evaluate((n) => window.__preview.game.autopilot().render(n), n); const f = await page.evaluate(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f + n, { timeout: 60000 }); };
  try { await page.evaluate(() => window.__preview.game.autopilot().peek((g) => { g.state.camDist = 6; g.state.camPitch = -0.12; })); await sleep(700); await draw(4); await page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 80 }); console.log(`      picture ${name}: ${JSON.stringify(await page.evaluate(() => { const g = window.__preview.game._game, me = g.heroF0(), w = [...g.npcs.values()].filter((n) => !n.gone && n.pos && Math.hypot(n.pos.x - me.x, n.pos.z - me.z) < 100).map((n) => `${n.localId || n.id} ${Math.round(Math.hypot(n.pos.x - me.x, n.pos.z - me.z))} m ${n.obj && n.obj.visible ? 'seen' : 'not drawn'}`); return w; }))}`); }
  catch (e) { console.log('      picture failed: ' + String(e).slice(0, 160)); }
  await page.evaluate(() => { window.__idle.on.moment = null; window.__preview.game.autopilot().pause(false); }).catch(() => {});
}
for (const x of list) {
  const t0 = Date.now(); let R = null, shot = 0;
  try {
    await pageFor(x.m, x.chapter, x.side);
    await page.evaluate(async ({ x }) => {
      const W = window.__preview, g = W.game._game, A = W.game.army(), wait = (ms) => new Promise((r) => setTimeout(r, ms)); window.__idle.on = null; g.autopilot.paused = false; if (g.failInfo) { g.hud.failScreen(null); g.failInfo = null; } if (g.runner.ctx) g.runner.quit(); await wait(300);
      if (x.place) W.game.teleport(x.place, 2); await A.start(x.m); g.sys.hpFloor = 1; const at = (id) => g.runner.ctx && g.runner.ctx.stageId === id;
      const quiet = async () => { for (let i = 0; i < 40 && [...g.npcs.values()].some((n) => !n.loaded && !n.gone); i++) await wait(500); };
      for (const id of x.way) { if (at(x.stage)) break; if (!at(id)) W.game.army().jump(id); await wait(900); await quiet(); for (let i = 0; i < 60 && g.choice; i++) { const c = document.querySelector('.g-choice'); if (c) c.click(); await wait(100); } }
      if (x.place) W.game.teleport(x.place, 2); if (!at(x.stage)) W.game.army().jump(x.stage); g.autopilot.paused = true; await wait(600); await quiet();          // (his clock stands till everybody is loaded: the goal is looked at from its first second)
      window.__idle.on = { goal: x.goal, stage: x.stage, place: x.place, r: x.r, sec: x.sec, t: 0, gap: 0, gapAt: [0, 0], blows: 0, what: {}, pos: new Map(), foe: 1e9, pics: x.pics, secs: x.secs, dodge: x.dodge }; g.autopilot.paused = false;
    }, { x: { ...x, pics: FOE, secs: PICS, dodge: !!x.dodge || process.env.DODGE === '1' } });
    for (;;) { R = await page.evaluate(() => { const J = window.__idle.on; return J ? { end: J.end, since: J.since, t: J.t, first: J.first, gap: J.gap, gapAt: J.gapAt, len: J.len, lost: J.lost, dead: J.dead, blows: J.blows, what: J.what, seat: J.seat, beside: J.beside, ward: J.ward, round: J.round, moment: J.moment, sent: (window.__preview.game._game.sys.foesCome || { log: [] }).log.slice(-6), foe: J.foe < 1e8 ? Math.round(J.foe) : null } : null; });
      // (the robot stops himself for the picture: the place is there, nobody is still loading, the camera is on the one who comes, and the picture is drawn after that)
      if ((FOE || PICS.length) && R && R.moment) { await picture(`${x.at.replace(/\//g, '-')}_${x.dodge || process.env.DODGE === '1' ? 'dodge_' : ''}${String(++shot).padStart(2, '0')}_${R.moment}`); }
      if (!R || R.end || Date.now() - t0 > 420000) break; await sleep(300); }
  } catch (e) { R = { end: 'error: ' + String(e && e.message || e).slice(0, 160) }; open = null; }
  const n = (v) => (typeof v === 'number' ? Math.round(v) : v), ran = R && R.len !== undefined; if (!ran) bad++;
  console.log('idle ' + JSON.stringify({ at: x.at, ...(x.dodge || process.env.DODGE === '1' ? { how: 'steps aside' } : {}), type: x.type, sec: x.sec, ran: ran ? n(R.len) : null, first: ran ? (R.first === undefined ? 'never' : n(R.first)) : null, nothing: ran ? n(R.gap) : null, from_to: ran ? R.gapAt.map(n) : null, end: R && R.end, dead_at: R && R.dead, blows: R && R.blows, nearest_foe_m: R && R.foe, sent: R && R.sent, seat: R && R.seat, beside: R && R.beside, ward: R && R.ward, round: R && R.round, what: R && R.what && Object.fromEntries(Object.entries(R.what).map(([k, v]) => [k, Math.round(v * 10) / 10])), params: x.params, stage_fails: x.fails, flags: x.flags, text: x.text, real_s: Math.round((Date.now() - t0) / 1000) }));
}
await browser.close(); server.close?.(); console.log(`${bad ? 'FAILED' : 'PASSED'}: ${list.length - bad} of ${list.length} goals ran, in ${Math.round((Date.now() - t00) / 60000)} minutes`); process.exit(bad ? 1 : 0);
