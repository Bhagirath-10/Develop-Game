// The first hour, played for a review (docs/reviews/first-hour.md): chapters 1 to 3 on a phone held sideways.
//   clock  how long the hour is: New game's own beats, then every story mission of the chapters asked for, played by the
//          test autopilot in its honest mode (it walks every metre, watches every cutscene, reads every answer).  A
//          recorder inside the page writes down every text with its game time, and shares the time out: cutscene, talk,
//          fight, minigame, walking while somebody talks, walking with nothing going on, standing still.
//   pics   the same missions with the real screens round them (the mission card, what comes after, the way to the next
//          one), a picture at each stage, each new talk, each answer, the fights, the way between; answers, Continue,
//          one fight a chapter and one drive are done by touch.
//   open   New game by touch to the first freedom, nothing skipped: every card of the opening, the fight, chapter 1's
//          first walk on the stick, a straight walk to the tree without sneaking, the horse, the town.
// Env: REVIEW_PARTS=clock,pics,open  REVIEW_CH=1,2,3  REVIEW_LANG=en|hi  REVIEW_VP=800|640  REVIEW_MIN=130 (stop after)  REVIEW_ONLY=ekalavya,arena (parts of mission ids)  REVIEW_CHOICE=1 (which answer he gives, from 0)  REVIEW_SIDE=kaurava|pandava (clock: whose side he took in chapter 10)  REVIEW_SHOTS=one_arrow:1,panic:20 or *:1.2 for every stage (clock: a picture so many game seconds into a stage; one_arrow:4h holds the autopilot's shot or minigame until then)
//   node preview/test_review1.mjs     (after: npm run build)      Pictures, report.json: preview/out/review1/
// It only fails when a mission cannot be played to its end or the page throws: what it finds is judged by a person.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('REVIEW_PARTS', ['proof', 'title', 'open', 'clock', 'pics']);
import { awake } from './awake.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const LANG = process.env.REVIEW_LANG === 'hi' ? 'hi' : 'en';
const VP = process.env.REVIEW_VP === '640' ? { width: 640, height: 360 } : { width: 800, height: 360 };
const PARTS = (process.env.REVIEW_PARTS || 'clock').split(',');
const CH = (process.env.REVIEW_CH || '1,2,3').split(',').map(Number);
const OUT = path.join(HERE, 'out', 'review1');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SLOW = process.env.CI ? 3 : 1;
const T0 = Date.now();
const LEFT = () => Number(process.env.REVIEW_MIN || 130) * 60000 - (Date.now() - T0);
const report = { started: new Date().toISOString(), lang: LANG, vp: VP, checks: [], shots: [], errors: [], missions: [], times: {} };
let failed = false;
const save = () => fs.writeFileSync(path.join(OUT, `report_${PARTS.join('-')}_${CH.join('')}_${LANG}.json`), JSON.stringify(report, null, 1));
const check = (what, ok, detail) => { report.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`); return !!ok; };
const step = (s) => console.log(`  [${Math.round((Date.now() - T0) / 1000)} s] ${s}`);
const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

// ---------------------------------------------------------------- the recorder (runs in the page)
function recorder() {
  const g = window.__preview.game._game; if (window.__rev) return;
  const R = window.__rev = { log: [], T: 0, spans: {}, quiet: [], jumps: [], pics: false, ask: null, taken: {}, per: {}, want: [] };
  const mid = () => (g.runner.ctx && g.runner.state !== 'idle' ? g.runner.ctx.def.id : null);
  const sid = () => (g.runner.ctx && g.runner.state !== 'idle' ? g.runner.ctx.stageId : null);
  const add = (kind, text, x) => { R.log.push({ t: Math.round(R.T * 10) / 10, m: mid(), s: sid(), kind, text, ...(x || {}) }); };
  R.add = add;
  // ask the autopilot to stand still for a picture, `after` game seconds from now
  const pic = (name, after = 0, cap = 1) => { if (!R.pics) return; const k = `${mid()}|${name}`; if ((R.taken[k] || 0) >= cap) return; R.taken[k] = (R.taken[k] || 0) + 1; R.want.push({ at: R.T + after, name }); };
  const H = g.hud;
  const wrap = (k, fn) => { const was = H[k].bind(H); H[k] = (...a) => { try { fn(...a); } catch (e) { add('rec-error', String(e)); } return was(...a); }; };
  let lastSub = null, lines = 0, conv = null;
  wrap('showSubtitle', (who, text, secs, info) => { if (text == null || text === lastSub) return; lastSub = text; add('line', text, { who, secs, conv: info && info.conversation, k: info && info.kind });
    const c = info && info.conversation; if (c !== conv) { conv = c; lines = 0; } lines++;
    if (c && (lines === 1 || lines === 4 || lines === 8)) pic(`talk_${c}_${lines}`, 0.7); });
  wrap('setObjective', (text) => { if (text) { add('objective', text); pic(`goal_${sid()}`, 1.5); } });
  wrap('showHint', (text) => { if (text) add('hint', text); });
  wrap('showWarning', (text) => { if (text && text !== H.lastWarning) { add('warning', text); pic('warning', 0.3); } });
  wrap('toast', (text) => add('toast', text));
  wrap('consequence', (html) => add('feed', String(html).replace(/<[^>]+>/g, '')));
  wrap('teaser', (i) => add('teaser', `${i.head} | ${i.title} | ${i.line} | ${i.where}`));
  wrap('chapterCard', (i) => add('chapter', `${i.n} ${i.title} | ${i.parva} | ${i.event}`));
  wrap('startCard', (def, text) => { add('card', text(def.title) + ' | ' + text(def.summary)); });
  wrap('setNext', (text) => { if (text && text !== H._next) add('next', text); });
  wrap('showTimer', (name, label, left) => { if (!H.timers.has(name)) add('timer', `${name} ${Math.round(left)} s`); });
  wrap('choices', (list) => { if (list) { add('choice', list.map((c) => c.label).join(' || ')); pic(`answer_${g.choice ? g.choice.conversation : ''}`, 0); } });
  wrap('failScreen', (info) => { if (info) { add('fail', info.reason || info.failId); pic('fail', 0, 3); } });
  g.bus.on('MissionEnded', (e) => add('ended', `${e.missionId} ${e.passed ? 'passed' : 'failed'}`));
  const pos = () => { const p = g.heroF0(); return { x: p.x, z: p.z }; };
  let last = pos(), run = null, foesT = 0, foes = [];
  const was = g.step.bind(g);
  g.step = (dt) => {
    was(dt); if (!(dt > 0)) return;
    R.T += dt;
    const p = pos(); const d = Math.hypot(p.x - last.x, p.z - last.z); last = p;
    if (d > 25) { R.jumps.push({ t: Math.round(R.T), m: mid(), s: sid(), metres: Math.round(d) }); }
    foesT -= dt; if (foesT <= 0) { foesT = 0.4; try { foes = mid() ? g.sys.foes().filter((f) => Math.hypot(f.pos.x - p.x, f.pos.z - p.z) < 25) : []; } catch { foes = []; } }
    const moving = d > 0.4 * dt && d < 25; const talk = !!g.runner.dialogue.current && !g.runner.dialogue.paused;
    const kind = g.cine ? 'cutscene' : g.choice ? 'answer' : foes.length ? 'fight' : (g.sys.mg || g.arch) ? 'minigame' : moving ? (talk ? 'move+talk' : 'move') : talk ? 'still+talk' : 'still';
    const key = `${mid() || '-'}|${sid() || '-'}`; const s = R.spans[key] = R.spans[key] || { from: Math.round(R.T), metres: 0, by: {} };
    s.by[kind] = (s.by[kind] || 0) + dt; if (moving) s.metres += d;
    if (kind === 'fight') { pic(`fight_${sid()}`, 1.2); }
    // a stretch of moving (or standing) with nothing said and nobody to fight
    if (kind === 'move' || kind === 'still') { if (!run) run = { t: Math.round(R.T), m: mid(), s: sid(), secs: 0, metres: 0 }; run.secs += dt; run.metres += moving ? d : 0; if (run.secs > 12 && !run.pic) { run.pic = true; pic(`quiet_${sid()}`, 0); } }
    else if (run) { if (run.secs >= 10) R.quiet.push({ ...run, secs: Math.round(run.secs), metres: Math.round(run.metres) }); run = null; }
    // a picture so many seconds into a stage (REVIEW_SHOTS)
    if (R.shots && sid()) { const was = R.stageKey; R.stageKey = mid() + '|' + sid(); if (R.stageKey !== was) R.stageT = 0; const t0 = R.stageT; R.stageT += dt; if (g.autopilot) g.autopilot.opts.leave = R.shots.some(([st, at, h]) => h && st === sid() && t0 <= at) ? ['minigame', 'hit_targets'] : []; for (const [st, at] of R.shots) if (st === sid() && t0 <= at && R.stageT > at) R.want.push({ at: R.T, name: `at_${st}_${at}` }); }
    // '*': a picture of every stage: so many seconds of free play into it, and (when it has a scene) so many into the scene
    if (R.shots && sid() && R.shots.some(([st]) => st === '*')) { const at = R.shots.find(([st]) => st === '*')[1], K = mid() + '|' + sid(); if (R.allKey !== K) { R.allKey = K; R.freeT = 0; R.cineT = 0; }
      const free = !g.cine && !g.choice; const x = free ? 'freeT' : 'cineT'; const o = R[x]; R[x] += dt; if (o <= at && R[x] > at) R.want.push({ at: R.T, name: `${String(g.def.stages.findIndex((q) => q.id === sid())).padStart(2, '0')}_${sid()}_${free ? 'play' : 'scene'}` }); }
    // pictures asked for
    const ap = g.autopilot;
    if (R.want.length && ap && ap.on && !ap.paused) { const i = R.want.findIndex((w) => w.at <= R.T); if (i >= 0) { const w = R.want.splice(i, 1)[0]; R.ask = { name: w.name, t: Math.round(R.T), m: mid(), s: sid() }; ap.paused = true; ap.shot = 'rev'; ap.renderLeft = 4; } }
  };
}

async function openPhone(name, query) {
  const ctx = await browser.newContext({ viewport: VP, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: playwright.devices['Pixel 7 landscape'].userAgent });
  const page = await ctx.newPage(); page.setDefaultTimeout(240000 * SLOW);
  page.on('pageerror', (e) => { report.errors.push(`${name}: ${String(e).slice(0, 300)}`); console.log('  page error:', String(e).slice(0, 300)); });
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/${query}${query.includes('?') ? '&' : '?'}lang=${LANG}`, { waitUntil: 'load' });
  const E = (fn, a) => page.evaluate(fn, a);
  const cdp = await ctx.newCDPSession(page);
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 * SLOW }); };
  let n = 0;
  // what stands on the screen, in words and in shares of it: the text's boxes over the whole
  const cover = () => E(() => { const seen = (e) => { for (let x = e; x && x !== document.documentElement; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden' || Number(c.opacity) < 0.15) return false; } return true; };
    const q = ['.g-objective', '.g-sub', '.g-choices', '.g-hint', '.g-teaser', '.g-chapter', '.g-card', '.g-next', '.g-feed', '.g-timers', '.g-toast', '[data-ui="mission_card"]', '[data-ui="next_card"]', '.g-screen']; const out = {};
    for (const s of q) for (const e of document.querySelectorAll(s)) { const r = e.getBoundingClientRect(); const t = (e.textContent || '').replace(/\s+/g, ' ').trim(); if (r.width > 4 && r.height > 4 && t && seen(e)) out[s] = { t: t.slice(0, 200), pct: Math.round(1000 * r.width * r.height / (innerWidth * innerHeight)) / 10 }; }
    try { const g = window.__preview.game._game, me = g.state.pos; const near = (l) => l.filter((n) => Math.hypot(n.x - me.x, n.z - me.z) < 60).length; const st = window.__preview.state && window.__preview.state(); out.people60 = { town: st && st.npcs ? near(st.npcs) : null, mission: [...g.npcs.values()].filter((n) => { const q = g.sceneOf(n.pos); return Math.hypot(q.x - me.x, q.z - me.z) < 60; }).length }; } catch (e) { out.people60 = String(e).slice(0, 80); }
    out.buttons = [...document.querySelectorAll('#hero-ui .hc-btn.on')].filter(seen).map((b) => { const r = b.getBoundingClientRect(); return `${b.dataset.hc}:${b.textContent.trim()} ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}`; }); return out; }).catch(() => null);
  const shot = async (file, note) => {
    const f = path.join(OUT, `${name}_${String(++n).padStart(3, '0')}_${file.replace(/[^a-z0-9_]/gi, '_').slice(0, 60)}.jpg`);
    await page.screenshot({ path: f, type: 'jpeg', quality: 72, timeout: 300000 });
    report.shots.push({ file: path.basename(f), note, wall: Math.round((Date.now() - T0) / 1000), screen: await cover() });
    return f;
  };
  const tapAt = async (p, hold = 0) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 5 }] }); if (hold) await sleep(hold); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const centre = (sel) => E((s) => { const b = document.querySelector(s); if (!b) return null; const r = b.getBoundingClientRect(); const cs = getComputedStyle(b); return r.width && cs.display !== 'none' && cs.visibility !== 'hidden' ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height } : null; }, sel);
  const tapBtn = async (hc, waitMs = 5000) => { const end = Date.now() + waitMs * SLOW; let p; for (;;) { p = await centre(`#hero-ui .hc-btn.on[data-hc="${hc}"]`); if (p || Date.now() > end) break; await frames(1); } if (!p) return false; await tapAt(p); await frames(2); return true; };
  const tapSel = async (sel, waitMs = 20000) => { const ok = await page.waitForSelector(sel, { state: 'visible', timeout: waitMs * SLOW }).then(() => true).catch(() => false); if (!ok) return false; await page.tap(sel).catch(() => {}); await sleep(300); return true; };
  const st = { x: VP.width * 0.16, y: VP.height * 0.72, id: 1 };
  const stickDown = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [st] });
  const stickTo = (dx, dy, r = 48) => cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...st, x: st.x + dx * r, y: st.y + dy * r }] });
  const stickUp = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }).catch(() => {});
  const word = () => E(() => { const b = document.querySelector('#hero-ui .hc-btn.on[data-hc="context"]'); return b ? b.textContent.trim() : null; });
  return { name, ctx, page, E, frames, shot, tapAt, tapBtn, tapSel, centre, stickDown, stickTo, stickUp, word, t0 };
}
// walk with the stick toward a place (or a person) of the game, at most `max` steps of two frames
async function walkTo(P, id, max, stop = 3, r = 48) {
  const at = () => P.E((i) => { const g = window.__preview.game._game; const n = g.npcByMission && g.npcByMission(i); const R = n ? n.pos : g.locF0(i); if (!R) return null; const me = g.heroF0(); return { d: Math.hypot(R.x - me.x, R.z - me.z), a: Math.atan2(R.x - me.x, R.z - me.z) - g.state.camYaw, T: window.__rev ? window.__rev.T : 0, stage: g.runner.ctx && g.runner.ctx.stageId, fail: !!g.failInfo }; }, id);
  let s = await at(); if (!s) return null; const s0 = s; await P.stickDown();
  for (let i = 0; i < max && s && s.d > stop && !s.fail && s.stage === s0.stage; i++) { await P.stickTo(-Math.sin(s.a), -Math.cos(s.a), r); await P.frames(2); s = await at(); }
  await P.stickUp(); await P.frames(1);
  return { from: Math.round(s0.d), to: s && Math.round(s.d), secs: s && Math.round(s.T - s0.T), fail: s && s.fail, stage: s && s.stage };
}
const ONLY = (process.env.REVIEW_ONLY || '').split(',').filter(Boolean);       // parts of mission ids: only these
const missionList = (P) => P.E(([chs, only]) => window.__preview.game.campaign && window.__preview.game._game.campaign.order.filter((m) => ['story', 'prep', 'deed'].includes(m.kind) && chs.includes(m.chapter) && (!only.length || only.some((x) => m.id.includes(x)))).map((m) => ({ id: m.id, ch: m.chapter, kind: m.kind, place: m.place })), [CH, ONLY]);
const runInfo = (P) => P.E(() => { const g = window.__preview.game._game, a = g.autopilot; return { status: a ? a.status : null, why: a && a.why, simT: a && Math.round(a.simT), stage: g.runner.ctx && g.runner.ctx.stageId, state: g.runner.state, fails: a ? a.fails : [], shot: a && a.paused ? a.shot : null, ask: window.__rev.ask, T: Math.round(window.__rev.T), pass: !!g.passResult || !!g.passShown, choice: !!g.choice, skippedKm: a && a.skippedKm, choices: a && a.choices }; });

// ---------------------------------------------------------------- clock
async function partClock() {
  const P = await openPhone('clock', '?title=0&events=0' + (process.env.REVIEW_SLOWCLEAR ? '&slowclear=' + process.env.REVIEW_SLOWCLEAR : '') + (process.env.REVIEW_LOOKWAIT ? '&lookwait=' + process.env.REVIEW_LOOKWAIT : ''));
  await P.page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 400000 * SLOW });
  report.times.opening_plan = await P.E(() => window.__preview.ui.openingPlan());
  await P.E(recorder); const SHOTS = (process.env.REVIEW_SHOTS || '').split(',').filter(Boolean).map((x) => [x.split(':')[0], parseFloat(x.split(':')[1] || 1), /h$/.test(x)]);
  if (SHOTS.length) await P.E((x) => { window.__rev.shots = x; }, SHOTS);
  // REVIEW_TRACE=<stage,stage>: a line for every second of the game in these stages: where he is, his turn, gait and speed, what
  // he runs into, what the robot is about; and in any case, where a mission stops, what stands round him, and a picture
  if (process.env.REVIEW_TRACE) await P.E((want) => { const g = window.__preview.game._game, st = want.split(','), T = window.__trace = []; let last = -9, knock = {};
    g.bus.on('MountBump', (e) => { knock[e.what] = (knock[e.what] || 0) + 1; });
    setInterval(() => { const c = g.runner.ctx, ap = g.autopilot; if (!c || !ap || !st.includes(c.stageId) || Math.abs(ap.simT - last) < 1 || T.length > 900) return; last = ap.simT; const s = g.state, m = g.c.heroControls.mount, k = g.f0ToKm(g.heroF0()), x = m.driving ? m.chariot : m.riding ? m.horse : null, F = ap.feet, w = F && F.way;
      T.push([last.toFixed(0), k.x.toFixed(4) + ',' + k.y.toFixed(4), x ? `${m.driving ? 'car' : 'horse'} turn ${x.yaw.toFixed(2)} gait ${m.gait} ${m.back > 0 ? 'back ' : ''}${x.speed.toFixed(1)} m/s` : `foot turn ${s.yaw.toFixed(2)} ${(s.speed || 0).toFixed(1)} m/s`, s.blocked ? 'at: ' + s.blocked : '', JSON.stringify(knock), w && w.pts ? 'way ' + w.pts.length + ' to ' + (() => { const q = g.f0ToKm(w.to); return q.x.toFixed(4) + ',' + q.y.toFixed(4); })() : w && w.why ? 'NO WAY: ' + w.why : '', (() => { const e = g.world.tileAt(k.x, k.y); return e && !e.cleared ? 'houses still being cleared' : ''; })(), (() => { let b = null; for (const q of (g.solid && g.solid.bodies) || []) { if (!q.pos || (x && q.ref === x) || q.state === 'hero' || q.ridden) continue; const d = Math.hypot(q.pos.x - s.pos.x, q.pos.z - s.pos.z); if (d > 0.4 && (!b || d < b.d)) b = { d, q }; } if (!b || b.d > 15) return ''; const f = x ? x.yaw : s.yaw, dx = b.q.pos.x - s.pos.x, dz = b.q.pos.z - s.pos.z; return `near: ${b.q.kind || b.q.state} ${b.q.id} ahead ${(dx * Math.sin(f) + dz * Math.cos(f)).toFixed(1)} side ${(dx * Math.cos(f) - dz * Math.sin(f)).toFixed(1)}`; })(),
        x && (x.swerve || m.tight > 0 || m.heldT > 0) ? `slow:${x.swerve ? ' goes round something' : ''}${m.tight > 0 ? ' tight' : ''}${m.heldT > 0 ? ' held' : ''}` : '', F && F.out ? 'turning off' : '',
        (() => { const R = window.__preview.radar && window.__preview.radar.state(), r = R && R.route; if (!r) return 'line: none'; let n = 0; for (let i = 1; i < r.length; i++) n += window.__preview.radar.segmentHits(r[i - 1], r[i]) ? 1 : 0; return `line: ${r.length - 1} parts${R.routeOk ? '' : ' (straight)'}${n ? ' THROUGH ' + n + ' WALLS' : ''}`; })(),
        [...g.world.tiles.values()].some((e) => e.collider && k.x >= e.tile.x && k.x < e.tile.x + 1 && k.y >= e.tile.y && k.y < e.tile.y + 1) ? '' : 'no walls in yet', g.sys.dark ? 'DARK' : '', g.clearingNear(g.heroF0(), 25) ? 'clearing' : '', ap.why].join(' ')); knock = {}; }, 8); }, process.env.REVIEW_TRACE);
  const list = await missionList(P); step('missions: ' + list.map((m) => m.id).join(', '));
  let prev = null;
  for (const m of list) {
    if (LEFT() < 240000) { step('out of time'); break; }
    const t0 = Date.now();
    const at0 = await P.E((a) => { const W = window.__preview, g = W.game._game; const me = g.heroF0(); W.game.campaign().jumpToMission(a.id, a.side ? { side: a.side } : {}); const p = a.place && g.location(a.place); const q = p && g.kmToF0(p); return { fromLast: a.prev && q ? Math.round(Math.hypot(q.x - me.x, q.z - me.z)) : null, hour: Math.round(g.hour * 10) / 10 }; }, { id: m.id, place: m.place, prev, side: process.env.REVIEW_SIDE || '' });
    await P.E(async (a) => { const W = window.__preview, g = W.game._game; await g.campaign.load(a.id); g.def = g.campaign.defs.get(a.id); W.game.teleport(g.def.giver.location, 2); W.game.autopilot({ honest: true, simPerFrame: 4, realMsPerFrame: 350, stuckSimS: 400, retries: 3, choice: a.ch }); const ap = g.autopilot;
      Object.assign(ap, { status: 'starting', started: false, startT: 0, why: null, simT: 0, fails: [], choices: [], skippedKm: 0, progressT: 0, sig: '', stageAt: {}, paused: false, oldResult: g.runner.lastResult, cool: new Map() }); ap.configure({ on: true }); }, { id: m.id, ch: Number(process.env.REVIEW_CHOICE || 0) });
    // a player cannot skip a road inside a mission: the autopilot's own cut (roads over 1.5 km) is taken out here, so the
    // hero, and whoever he follows, go every metre (REVIEW_SKIP=1 leaves the cut in)
    if (process.env.REVIEW_SKIP !== '1') await P.E(() => { const g = window.__preview.game._game, ap = g.autopilot; if (ap.whole) return; ap.whole = true;
      const near = (p) => { const h = g.heroF0(); const dx = p.x - h.x, dz = p.z - h.z, L = Math.hypot(dx, dz); if (L < 1200) return p; const q = p.clone(); q.x = h.x + dx / L * 1000; q.z = h.z + dz / L * 1000; return q; };
      const travel = ap.travel.bind(ap); ap.travel = (p, v, dt, stop, why) => { const q = near(p); return travel(q, v, dt, q === p ? stop : 0, why) && q === p; };
      const jump = ap.jump.bind(ap); ap.jump = (p) => { const q = near(p); return jump(q) && q === p; };
      const follow = ap.do_follow.bind(ap); ap.do_follow = (o, dt) => { const mv = g.sys.moveThing; g.sys.moveThing = function (x, q) { if (Math.hypot(q.x - x.pos.x, q.z - x.pos.z) > 100) return; return mv.call(this, x, q); }; try { follow(o, dt); } finally { delete g.sys.moveThing; } }; });
    // the robot's last 20 s of the game, a line a second: where he is, how far from what he goes to, the corner he goes to next, what stops him
    await P.E(() => { const g = window.__preview.game._game, f = g.autopilot.feet; if (f.trail) return; f.trail = []; const go = f.go.bind(f), n = (v) => +v.toFixed(1); let at = 0;
      f.go = (p, speed, dt, stop) => { at += dt; if (at >= 1) { at = 0; const h = g.heroF0(), w = f.way, c = w && w.pts && w.pts[0]; f.trail.push([n(h.x - p.x), n(h.z - p.z), c ? [n(c.x - p.x), n(c.z - p.z), w.pts.length] : 'straight', g.state.blocked || '', f.side && f.side.t > 0 ? 'to a side' : '', f.ways.shun.length]); if (f.trail.length > 20) f.trail.shift(); } return go(p, speed, dt, stop); }; });
    const logFrom = await P.E(() => window.__rev.log.length); const T1 = await P.E(() => window.__rev.T);
    let a; for (;;) { await sleep(SHOTS.length ? 300 : 1500); a = await runInfo(P);
      if (a.shot === 'rev') { await P.frames(3); await P.shot(`${m.id.slice(0, 14)}_${a.ask.name}`, `${a.ask.s}, game time ${a.ask.t} s`); await P.E(() => { const x = window.__preview.game._game.autopilot; x.shot = null; x.paused = false; }); continue; }
      if (['passed', 'failed', 'softlock'].includes(a.status) || Date.now() - t0 > 1500000 || LEFT() < 60000) break; }
    if (a.status === 'softlock') { console.log('  stopped: ' + JSON.stringify(await P.E(() => { const g = window.__preview.game._game, h = g.heroF0(), k = (p) => { const q = g.f0ToKm(p); return [+q.x.toFixed(4), +q.y.toFixed(4)]; }, d = (p) => Math.round(Math.hypot(p.x - h.x, p.z - h.z) * 10) / 10, near = (l, n) => l.filter((x) => x.pos && !x.gone && d(x.pos) < 12).map((x) => [n(x), d(x.pos), ...k(x.pos)]), o = g.sceneOf(h.clone()), walls = [];
      for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, v = g.state.pos.clone().set(Math.sin(a), 0, Math.cos(a)); let r = 0; for (let m = 1; m <= 12 && !r; m++) if (g.c.wallAhead(g.state.pos, v, m)) r = m; walls.push(r || '-'); }
      return { at: k(h), y: +h.y.toFixed(2), turn: +g.state.yaw.toFixed(2), blocked: g.state.blocked, wall_m_in_16_directions: walls.join(' '), people: near([...g.npcs.values()], (x) => x.localId || x.id), things: near([...g.props.values()], (x) => x.localId || x.model), feet: g.autopilot.feet.held && g.autopilot.feet.held(), jumps: g.autopilot.feet.report && g.autopilot.feet.report(), settled: g.settled.counts, dark: g.sys.darkFor, hero_floor: +(g.ground(h) ?? 0).toFixed(2),
        pickups: (g.sys.pickups || []).map((p) => ({ taken: p.taken, from_hero: [+(p.pos.x - h.x).toFixed(2), +(p.pos.z - h.z).toFixed(2)], y: +p.pos.y.toFixed(2), floor: +(g.ground(p.pos) ?? 0).toFixed(2), can_stand: g.solid.clearAt(g.sceneOf(p.pos.clone()), { r: 0.3, things: true }), can_come: g.settled.open(p.pos, 0.6) })),
        cars: [...g.props.values()].filter((p) => p.car && !p.gone && d(p.pos) < 12).map((p) => ({ id: p.localId, from_hero: [+(p.pos.x - h.x).toFixed(2), +(p.pos.z - h.z).toFixed(2)], yaw: +p.look.rotation.y.toFixed(2), car: p.car === true ? true : String(p.car), y: +p.pos.y.toFixed(2) })), own_car: (() => { const c = g.c.heroControls.mount.chariot; if (!c || !c.pos) return null; const o = g.sceneOf(h.clone()); return { from_hero: [+(c.pos.x - o.x).toFixed(2), +(c.pos.z - o.z).toFixed(2)], yaw: +c.yaw.toFixed(2) }; })(),
        last_20_s: '[from the goal x, z, next corner, blocked, side, shun] ' + JSON.stringify(g.autopilot.feet.trail) }; }).catch((e) => String(e)))); await P.shot(`${m.id.slice(0, 24)}_stopped`, String(a.why)); }
    if (process.env.REVIEW_TRACE) { const T = await P.E(() => window.__trace.splice(0)); if (T.length) console.log(`  trace of ${m.id} (second, km, what he has under him, knocks since the last line, why)\n    ` + T.join('\n    ')); }
    const out = await P.E((x) => { const R = window.__rev; return { T: R.T, log: R.log.slice(x), spans: R.spans, quiet: R.quiet.filter((q) => q.m), jumps: R.jumps.splice(0), stageAt: window.__preview.game._game.autopilot.stageAt }; }, logFrom);
    const spans = Object.fromEntries(Object.entries(out.spans).filter(([k]) => k.startsWith(m.id + '|')).map(([k, v]) => [k.split('|')[1], { metres: Math.round(v.metres), by: Object.fromEntries(Object.entries(v.by).map(([q, s]) => [q, Math.round(s * 10) / 10])) }]));
    const total = {}; let metres = 0; for (const s of Object.values(spans)) { metres += s.metres; for (const [k, v] of Object.entries(s.by)) total[k] = Math.round((total[k] || 0) + v); }
    const rec = { id: m.id, status: a.status, why: a.why, wall_s: Math.round((Date.now() - t0) / 1000), game_s: Math.round(out.T - T1), from_last_end_m: at0.fromLast, total, metres, skippedKm: a.skippedKm, spans, quiet: out.quiet.filter((q) => q.m === m.id), jumps: out.jumps, fails: a.fails, choices: a.choices, log: out.log };
    report.missions.push(rec); prev = m.id; save();
    console.log(`CLOCK ${m.id}: ${rec.status} ${rec.game_s} s ${JSON.stringify(total)} ${metres} m, skipped ${rec.skippedKm} km, from the last end ${rec.from_last_end_m} m, fails ${rec.fails.length}, wall ${rec.wall_s} s`);
    const lifts = await P.E(() => { const a = window.__preview.game._game.autopilot, l = a.lifts || {}; a.lifts = {}; return Object.fromEntries(Object.entries(l).map(([k, v]) => [k, v.s ?? null])); }); if (Object.keys(lifts).length) check(`clock: ${m.id}: who or what is carried is on his shoulder within 5 s of his coming to it`, Object.values(lifts).every((x) => x !== null && x <= 5), lifts);
    check(`clock: ${m.id} is played to its end`, a.status === 'passed', { why: a.why, stage: a.stage, fails: a.fails });
    await P.E(() => { const g = window.__preview.game._game; g.autopilot.configure({ on: false }); g.hud.failScreen(null); g.passShown = false; g.passResult = null; g.failInfo = null; if (g.runner.busy) g.runner.quit(); });
    await P.frames(3);
  }
  await P.ctx.close();
}

// ---------------------------------------------------------------- pics
const HAND = { ch01_school_of_arms: ['defeat'], ch02_sons_of_the_reins: ['drive_chariot'], ch02_karnas_challenge: ['defeat'], ch03_march_of_the_levy: ['defeat'] };
async function partPics() {
  const P = await openPhone(`p${CH.join('')}_${LANG}`, '?title=1&events=0');
  const { page, E, frames, shot, tapSel, tapBtn, tapAt } = P;
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 400000 * SLOW });
  await E(() => window.__preview.ui.skipToPlay()); await frames(3); await E(recorder);
  await E(() => { const g = window.__preview.game._game; for (const f of ['ch01.horse_lent', 'ch01.horse_taken', 'opening.town']) g.flags.set(f, true); window.__rev.pics = true; });
  const list = await missionList(P);
  for (const m of list) {
    if (LEFT() < 600000) { step('out of time before ' + m.id); report.outOfTime = m.id; break; }
    const tag = m.id.replace(/_.*/, '') + '_' + m.id.split('_').slice(-1)[0]; const t0 = Date.now();
    await E(async (a) => { const W = window.__preview, g = W.game._game; if (g.runner.busy) g.runner.quit(); W.game.campaign().jumpToMission(a.id, {}); await g.campaign.load(a.id); g.def = g.campaign.defs.get(a.id); if (g.ensureGiver) g.ensureGiver(g.def); W.game.teleport(g.def.giver.location, 14); W.game.face(g.def.giver.location); }, m);
    await frames(8); await shot(`${tag}_giver`, 'by the giver: what a player sees before the start');
    const w = await walkTo(P, (await E(() => window.__preview.game._game.def.giver.location)), 40, 1.6);
    for (let i = 0; i < 12 && !(await E(() => window.__preview.game._game.triggers.offered)); i++) await frames(2);
    const word = await P.word(); await shot(`${tag}_offer`, `at the marker: "${word}"`);
    if (!(await tapBtn('context', 4000)) || !(await E(() => window.__preview.game._game.runner.busy))) await E((id) => { const g = window.__preview.game._game; if (!g.runner.busy) g.triggers.accept(id); }, m.id);
    await frames(3); await shot(`${tag}_card`, 'the start card');
    await E((leave) => { const W = window.__preview; const a = W.game.autopilot({ honest: true }); const g = W.game._game; const ap = g.autopilot; a.configure({ honest: true, simPerFrame: 2, realMsPerFrame: 300, stuckSimS: 400, retries: 3, choice: 0, leave, on: true });
      Object.assign(ap, { status: 'running', started: true, simT: ap.simT, fails: [], choices: [], paused: false, progressT: ap.simT, sig: '', oldResult: g.runner.lastResult }); }, HAND[m.id] || []);
    let a; let fought = false; const mEnd = Date.now() + 40 * 60000;
    for (;;) {
      await sleep(400); a = await runInfo(P);
      if (a.shot === 'rev') { await frames(3); await shot(`${tag}_${a.ask.name}`, `${a.ask.s}, game time ${a.ask.t} s`);
        if (/^answer_/.test(a.ask.name)) { await awake(page); const p = await P.centre('#game-ui .g-choice'); if (p) { await tapAt(p); await E(() => { const x = window.__preview.game._game.autopilot; x.paused = false; }); await frames(2); } }
        await E(() => { const x = window.__preview.game._game.autopilot; x.shot = null; x.paused = false; }); continue; }
      if (a.why && /left to the test/.test(a.why) && !fought) { fought = true; await (/drive/.test(a.why) ? handDrive(P, tag, m.id) : handFight(P, tag, m.id)); await E(() => window.__preview.game._game.autopilot.configure({ on: true, leave: [] })); continue; }
      if (['passed', 'failed', 'softlock'].includes(a.status) || Date.now() > mEnd || LEFT() < 300000) break;
    }
    check(`pics: ${m.id} is played to its end`, a.status === 'passed', { status: a.status, why: a.why, stage: a.stage, fails: a.fails });
    await E(() => { const g = window.__preview.game._game; g.autopilot.configure({ on: false }); });
    if (a.status === 'passed') {
      await page.waitForSelector('[data-ui="mission_card"], .g-screen.pass', { timeout: 30000 * SLOW }).catch(() => {});
      await sleep(1500); await shot(`${tag}_done`, 'mission complete');
      (await tapSel('[data-ui="card_continue"]', 8000)) || (await tapSel('.g-screen.pass [data-action="continue"]', 4000));
      await sleep(1200); await frames(4); await shot(`${tag}_after1`, 'right after Continue');
      await frames(14); await shot(`${tag}_after2`, 'a little later: what tells me where to go');
      await E(() => { for (const b of document.querySelectorAll('[data-ui="next_card"] button')) if (/close|roam|later|✕|×/i.test(b.textContent + (b.dataset.ui || ''))) { b.click(); break; } });
    }
    const log = await E(() => window.__rev.log.splice(0));
    report.missions.push({ id: m.id, status: a.status, fails: a.fails, walk: w, word, wall_s: Math.round((Date.now() - t0) / 1000), log }); save();
    step(`${m.id} ${a.status} in ${Math.round((Date.now() - t0) / 1000)} s`);
  }
  await P.ctx.close();
}
// a fight by touch as a new player: walk at the nearest man, tap Strike and nothing else
async function handFight(P, tag, id) {
  const { E, frames, shot, tapBtn } = P; await E(() => window.__preview.game._game.autopilot.configure({ on: false })); await frames(3);
  const look = () => E(() => { const g = window.__preview.game._game; const me = g.heroF0(); const f = g.sys.foes().map((x) => ({ id: x.id, hp: Math.round(x.hp ?? 100), d: Math.hypot(x.pos.x - me.x, x.pos.z - me.z), a: Math.atan2(x.pos.x - me.x, x.pos.z - me.z) - g.state.camYaw })).sort((p, q) => p.d - q.d); return { f, hp: Math.round(g.sys.heroHp), fail: !!g.failInfo, T: window.__rev.T }; });
  let s = await look(); for (let i = 0; i < 20 && !s.f.length; i++) { await frames(3); s = await look(); }
  const out = { mission: id, foes: s.f.length, hp0: s.hp, taps: 0, landed: 0, hp: [], T0: s.T }; let pics = 0;
  const end = Date.now() + 420000;
  while (s.f.length && !s.fail && Date.now() < end && out.taps < 90) {
    if (s.f[0].d > 1.9) { await P.stickDown(); for (let i = 0; i < 8 && s.f.length && s.f[0].d > 1.7; i++) { await P.stickTo(-Math.sin(s.f[0].a), -Math.cos(s.f[0].a)); await frames(1); s = await look(); } await P.stickUp(); if (!s.f.length) break; }
    const b = s.f[0]; await tapBtn('attack', 2000); out.taps++; s = await look(); const n = s.f.find((x) => x.id === b.id); if (!n || n.hp < b.hp) out.landed++; if (out.taps % 5 === 0) out.hp.push(s.hp);
    if ([2, 8, 20].includes(out.taps) && pics < 3) { pics++; await shot(`${tag}_hand_fight${pics}`, `Strike tapped ${out.taps} times: ${s.f.length} standing, prana ${s.hp}`); }
  }
  out.left = s.f.length; out.hpEnd = s.hp; out.fail = s.fail; out.game_s = Math.round(s.T - out.T0); await shot(`${tag}_hand_fight_end`, `the end: ${out.left} standing, prana ${out.hpEnd}`);
  (report.fights = report.fights || []).push(out); console.log('HANDFIGHT', JSON.stringify(out));
}
async function handDrive(P, tag, id) {
  const { E, frames, shot, tapBtn } = P; await E(() => window.__preview.game._game.autopilot.configure({ on: false })); await frames(4);
  const out = { mission: id, word: await P.word(), path: [] }; await shot(`${tag}_drive0`, `before the drive: "${out.word}"`);
  if (/Board|Reins|Drive|Chariot|Mount|रथ|चढ़/i.test(out.word || '')) { await tapBtn('context', 4000); await frames(4); }
  const st = () => E(() => { const g = window.__preview.game._game; const ap = g.autopilot; const me = g.heroF0(); const r = g.sys.race; let p = r && r.route && r.route[r.next] ? g.kmToF0(r.route[r.next].km) : null; if (!p) { const o = g.runner.tracker.active.find((x) => x.state === 'active' && ['drive_chariot', 'race'].includes(x.def.type)); if (o) p = ap.posOf(ap.placeOf(o)); } const m = window.__preview.hero.state().mount; return { d: p ? Math.hypot(p.x - me.x, p.z - me.z) : null, a: p ? Math.atan2(p.x - me.x, p.z - me.z) - g.state.camYaw : 0, driving: m.driving, gait: m.gait, speed: m.chariot && m.chariot.speed, T: window.__rev.T, stage: g.runner.ctx && g.runner.ctx.stageId, fail: !!g.failInfo }; });
  let s = await st(); out.driving0 = s.driving; if (!s.driving) { await E(() => { const g = window.__preview.game._game; const o = g.runner.tracker.active.find((x) => x.state === 'active' && ['drive_chariot', 'race'].includes(x.def.type)); if (o) g.sys.mount(o.def); }); await frames(10); s = await st(); }
  const s0 = s; for (let k = 0; k < 3; k++) await tapBtn('faster', 2000);
  await P.stickDown(); const end = Date.now() + 300000; let i = 0;
  while (Date.now() < end && s.stage === s0.stage && !s.fail) { await P.stickTo(-Math.sin(s.a), -Math.cos(s.a)); await frames(2); s = await st(); out.path.push(s.d == null ? null : Math.round(s.d)); if ([12, 60, 140].includes(++i)) { await shot(`${tag}_drive${i}`, `driving: ${Math.round(s.d)} m to the mark, gait ${s.gait}`); } }
  await P.stickUp(); out.end = s; out.game_s = Math.round(s.T - s0.T); (report.drives = report.drives || []).push(out); console.log('HANDDRIVE', JSON.stringify(out).slice(0, 700));
}

// ---------------------------------------------------------------- open: New game to the first freedom, by touch
async function partOpen() {
  const P = await openPhone(`o_${LANG}`, '?who=1&title=1&events=1&encounters=1&curio=1&next=1');
  const { page, E, frames, shot, tapSel, tapBtn, tapAt } = P;
  const mode = () => E(() => window.__preview.ui.mode());
  await sleep(2500); await shot('loading', 'the first launch');
  await page.waitForFunction(() => window.__preview && window.__preview.ui && ['who', 'title'].includes(window.__preview.ui.mode()), null, { timeout: 300000 * SLOW });
  report.times.first_screen_s = Math.round((Date.now() - P.t0) / 1000);
  await shot('who', 'the first screen'); await tapSel('[data-ui="who_play"]'); await page.waitForFunction(() => window.__preview.ui.mode() === 'title', null, { timeout: 90000 * SLOW });
  await sleep(1500); await shot('title', 'the title'); await page.waitForFunction(() => window.__preview.ready, null, { timeout: 400000 * SLOW }); report.times.ready_s = Math.round((Date.now() - P.t0) / 1000);
  await tapAt({ x: VP.width - 40, y: VP.height - 30 }); await page.waitForFunction(() => window.__preview.ui.mode() === 'menu', null, { timeout: 60000 * SLOW }); await shot('menu', 'the menu');
  await E(recorder); await E(() => { window.__rev.pics = false; });
  report.times.opening_plan = await E(() => window.__preview.ui.openingPlan());
  await tapSel('[data-ui="new_game"]'); await page.waitForFunction(() => window.__preview.ui.mode() === 'intro', null, { timeout: 120000 * SLOW });
  // every beat of the opening is held for its picture
  const beat = async (sel, name) => { await page.waitForFunction((s) => { const u = window.__preview.ui; if (s.i != null ? (u.introLine() >= s.i && u.mode() === 'intro') : document.querySelector(s.q)) { u.holdIntro(true); return true; } return u.mode() === 'play'; }, sel, { timeout: 240000 * SLOW, polling: 60 }); if ((await mode()) !== 'intro') return false; await sleep(3500); await shot(name, 'the opening: ' + name + ': ' + (await E(() => (document.querySelector('.in-sub span') || {}).textContent || ''))); await E(() => window.__preview.ui.holdIntro(false)); return true; };
  await beat({ i: 0 }, 'cold1'); await beat({ i: 1 }, 'cold2');
  await page.waitForFunction(() => window.__preview.ui.fight().on, null, { timeout: 240000 * SLOW });
  const f0 = Date.now(); await frames(3); await shot('gate0', 'the first control');
  const seen = new Set(); let taps = 0, near = 0;
  for (;;) {
    const s = await E(() => { const u = window.__preview.ui; return { ...u.fight(), hint: window.__preview.game._game.hud.hintBox.classList.contains('on') ? window.__preview.game._game.hud.lastHint : null }; });
    if (!s.on || Date.now() - f0 > 1300000) { if (s.on) await E(() => window.__preview.ui.skipFight()); break; }
    if (s.hint && !seen.has(s.hint)) { seen.add(s.hint); await shot('gate_hint_' + seen.size, `${s.hint}: ${s.foes.filter((f) => !f.down).length} up, prana ${s.hp}, ${s.t} s`); }
    const up = s.foes.filter((f) => !f.down && !f.gone); near = up.filter((f) => f.dist < 3).length;
    if (near) { await tapBtn('attack', 1500); taps++; if (taps === 6 || taps === 16) await shot('gate_fight_' + taps, `${up.length} up, prana ${s.hp}, ${s.t} s`); } else await frames(2);
  }
  report.coldFight = { ...(await E(() => window.__preview.ui.fightResult())), taps, wall_s: Math.round((Date.now() - f0) / 1000) }; console.log('COLDFIGHT', JSON.stringify(report.coldFight));
  await beat({ i: 2 }, 'cold3'); await beat({ i: 3 }, 'cold4'); await beat({ q: '.in-title' }, 'title_card'); await beat({ q: '.in-years' }, 'years');
  for (let i = 0; i < 6; i++) await beat({ i: 6 + i }, 'intro' + (i + 1));
  await page.waitForFunction(() => window.__preview.ui.mode() === 'play' && window.__preview.game.state().mission === 'stage', null, { timeout: 240000 * SLOW });
  await frames(3); await shot('ch01_card', 'chapter 1: the start card');
  const G = () => E(() => { const s = window.__preview.game.state(); return { stage: s.stage, cine: !!s.cine, conv: s.conversation, T: window.__rev.T, fail: s.fail }; });
  let s = await G(); let k = 0; const tl = Date.now();
  while (s.stage === 'intro' && Date.now() - tl < 300000) { if (k < 3) await shot('ch01_talk' + (++k), 'the first talk'); await tapAt({ x: VP.width / 2, y: VP.height * 0.4 }); await frames(4); s = await G(); }
  await frames(6); await shot('ch01_bows', 'the first goal');
  await tapBtn('sprint', 500); // (none on a phone: only to see that nothing happens)
  report.walkBows = await walkTo(P, 'loc_school_range', 26, 6); await shot('ch01_walk', 'the walk with the bows'); console.log('WALK', JSON.stringify(report.walkBows));
  // the rest of the walk by the autopilot, then the tree: straight at it, as someone who did not read
  const auto = async (until, ms, leave = []) => { await E((lv) => { const W = window.__preview; const a = W.game.autopilot({ honest: true }); a.configure({ honest: true, simPerFrame: 2, realMsPerFrame: 300, leave: lv, on: true }); const g = W.game._game; Object.assign(g.autopilot, { status: 'running', started: true, fails: [], paused: false, oldResult: g.runner.lastResult }); }, leave); const e = Date.now() + ms; let x; for (;;) { await sleep(700); x = await runInfo(P); if (until(x) || Date.now() > e || ['passed', 'failed', 'softlock'].includes(x.status)) break; } await E(() => window.__preview.game._game.autopilot.configure({ on: false })); await frames(3); return x; };
  await auto((x) => x.stage !== 'carry_bows', 600000, ['reach_unseen']); await frames(6); await shot('ch01_bird', 'the second goal: the bird');
  report.naiveSneak = await walkTo(P, 'loc_school_tree_target', 90, 1.5); console.log('NAIVE SNEAK', JSON.stringify(report.naiveSneak)); await shot('ch01_bird2', 'after walking straight to the tree');
  if (await E(() => !!window.__preview.game._game.failInfo)) { await sleep(800); await shot('ch01_fail', 'the first fail screen'); await E(() => window.__preview.game._game.retry()); await frames(4); }
  await auto((x) => x.stage === 'practice', 900000, ['hit_targets']); await frames(2); await shot('ch01_archery0', 'the bow lesson: the first words'); await frames(8); await shot('ch01_archery', 'the bow lesson: the buttons');
  // one arrow by touch: hold Aim / Draw as the button says
  const draw = await P.centre('#hero-ui .hc-btn.on[data-hc="draw"]') || await P.centre('#hero-ui .hc-btn.on[data-hc="attack"]'); report.archButtons = report.shots[report.shots.length - 1].screen.buttons;
  if (draw) { await tapAt(draw, 2500); await frames(3); await shot('ch01_arrow', 'after one held Draw'); report.arrow = await E(() => { const a = window.__preview.game._game.arch; return a ? { left: a.left, hits: a.hits } : null; }); console.log('ARROW', JSON.stringify(report.arrow)); }
  await auto((x) => x.choice || x.stage === 'the_shove', 1500000, ['choose', 'defeat']); await frames(3); await shot('ch01_servant', 'the servant asks');
  await auto((x) => x.stage === 'the_shove', 600000, ['defeat']); await shot('shove1', 'the first moment of the scuffle'); await sleep(2500); await shot('shove2', 'the scuffle, a little later'); await handFight(P, 'open', 'ch01_school_of_arms'); 
  await auto((x) => x.pass, 1500000); await page.waitForSelector('[data-ui="mission_card"], .g-screen.pass', { timeout: 60000 * SLOW }).catch(() => {}); await sleep(1500); await shot('ch01_done', 'mission complete');
  (await tapSel('[data-ui="card_continue"]', 9000)) || (await tapSel('.g-screen.pass [data-action="continue"]', 4000));
  const T1 = await E(() => window.__rev.T); const free = Date.now(); let i = 0;
  // free: stand and look for a minute of game time, a picture each time the words on the screen change
  let was = ''; while ((await E(() => window.__rev.T)) - T1 < 45 && Date.now() - free < 900000) { await frames(5); const now = await E(() => ['.g-sub.on', '.g-hint.on', '.g-teaser.on', '.g-chapter.on', '[data-ui="next_card"]', '.g-next.on'].map((q) => (document.querySelector('#game-ui ' + q) || document.querySelector(q) || {}).textContent || '').join('|').replace(/[\d.]+/g, '')); if (now !== was && i < 9) { was = now; await shot('free' + (++i), 'free roam, ' + Math.round((await E(() => window.__rev.T)) - T1) + ' s after Continue'); }
    const o = await E(() => window.__preview.game.opening().state()); if (o.horse && o.horse.dist < 3 && !o.riding && i > 2) { const w = await P.word(); await tapBtn('context', 2000); await frames(3); report.horseWord = report.horseWord || w; } }
  await walkTo(P, 'loc_market_lane', 40, 5); await shot('free_ride', 'riding into the town');
  report.freeLog = await E(() => window.__rev.log.splice(0)); save();
  await P.ctx.close();
}

// where does "Tap to start" lead?  a quick tap at nine points of the title: the menu must open, nothing in it
async function partTitle() {
  const P = await openPhone(`t_${LANG}_${VP.width}`, '?title=1'); const { page, E, shot, tapAt } = P; report.title = [];
  await page.waitForFunction(() => window.__preview && window.__preview.ready && ['who', 'title'].includes(window.__preview.ui.mode()), null, { timeout: 400000 * SLOW });
  if ((await E(() => window.__preview.ui.mode())) === 'who') { await P.tapSel('[data-ui="who_play"]'); await page.waitForFunction(() => window.__preview.ui.mode() === 'title'); }
  for (const [fx, fy] of [[0.5, 0.5], [0.5, 0.75], [0.3, 0.5], [0.2, 0.4], [0.2, 0.6], [0.4, 0.6], [0.7, 0.6], [0.85, 0.85]]) {
    await sleep(700); await tapAt({ x: VP.width * fx, y: VP.height * fy }, 60); await sleep(1500);
    const at = await E(() => { const e = document.querySelector('.ui-panel h1, .ui-panel h2, .ui-head b, [data-ui="back"]'); return { mode: window.__preview.ui.mode(), stack: (window.__preview.ui._u || {}).stack, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 90), e: e && e.textContent }; });
    report.title.push({ fx, fy, ...at }); console.log('TITLE', fx, fy, JSON.stringify(at)); if (fx === 0.5 && fy === 0.5) await shot('tap_middle', 'after one tap in the middle of the title');
    await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && window.__preview.ready && window.__preview.ui.mode() === 'title', null, { timeout: 400000 * SLOW });
  }
  save(); await P.ctx.close();
}

// can a player's own thumb do these stages?  the autopilot plays to the stage, then the stick is held toward the one to follow
async function partProof() {
  const P = await openPhone('proof', '?title=0&events=0'); report.proof = [];
  await P.page.waitForFunction(() => window.__preview && window.__preview.ready, null, { timeout: 400000 * SLOW }); await P.E(recorder);
  for (const [id, stage, obj, goal, secs] of [['ch01_raising_the_arena', 'measure', 'npc_drona', 'loc_arena_boundary', 40], ['ch01_ekalavya', 'lead_dog', 'npc_arjuna', 'loc_deer_meadow', 60], ['ch03_the_second_assault', 'the_gate', 'npc_bhima', 'loc_kampilya_gate', 200]]) {
    await P.E(async (a) => { const W = window.__preview, g = W.game._game; W.game.campaign().jumpToMission(a, {}); await g.campaign.load(a); g.def = g.campaign.defs.get(a); W.game.teleport(g.def.giver.location, 2); W.game.autopilot({ honest: true, simPerFrame: 2, realMsPerFrame: 350, stuckSimS: 400, retries: 3 }); const ap = g.autopilot;
      Object.assign(ap, { status: 'starting', started: false, startT: 0, why: null, simT: 0, fails: [], choices: [], progressT: 0, sig: '', stageAt: {}, paused: false, oldResult: g.runner.lastResult, cool: new Map() }); ap.configure({ on: true, leave: ['follow'] }); }, id);
    const e = Date.now() + 600000; let x; for (;;) { await sleep(300); x = await runInfo(P); if (x.stage === stage || Date.now() > e || ['failed', 'softlock'].includes(x.status)) break; }
    await P.E(() => window.__preview.game._game.autopilot.configure({ on: false }));
    const at = () => P.E((a) => { const g = window.__preview.game._game, n = g.sys.entities(a.obj)[0], me = g.heroF0(), G = g.locF0(a.goal), c = g.runner.ctx; const d = (p, q) => p && q ? Math.round(Math.hypot(p.x - q.x, p.z - q.z)) : null;
      return { T: Math.round(window.__rev.T * 10) / 10, stage: c && c.stageId, me_to_him: n && d(n.pos, me), him_to_goal: n && d(n.pos, G), lead_speed: n && n.lead ? n.lead.speed : null, task: n && n.task, a: n && Math.atan2(n.pos.x - me.x, n.pos.z - me.z) - g.state.camYaw, speed: Math.round(g.state.speed * 10) / 10, timers: c ? [...c.timers.entries()].map(([k, t]) => `${k} ${Math.round(t.left)}`) : [], fail: g.failInfo ? (document.querySelector('.g-screen')?.textContent || 'failed').slice(0, 120) : null }; }, { obj, goal });
    const rec = { id, stage, track: [] }; let s = await at(); const T0 = s.T; rec.track.push(s); await P.shot(`${id}_start`, JSON.stringify(s)); await P.stickDown(); let last = s.T, retried = 0;
    while (s.T - T0 < secs && s.stage === stage) {
      if (s.a != null && !s.fail) await P.stickTo(-Math.sin(s.a), -Math.cos(s.a), 60); await P.frames(3); s = await at(); if (s.T - last > 5 || s.fail) { rec.track.push(s); last = s.T; }
      if (s.fail) { await P.stickUp(); await sleep(900); await P.shot(`${id}_fail${retried}`, s.fail); if (retried++) break; await P.E(() => window.__preview.game._game.retry()); await P.frames(6); s = await at(); rec.track.push({ retry: true, ...s }); await P.shot(`${id}_again`, JSON.stringify(s)); await P.stickDown(); }
    }
    await P.stickUp(); await P.shot(`${id}_end`, JSON.stringify(s)); report.proof.push(rec); save(); console.log('PROOF', JSON.stringify(rec));
    await P.E(() => { const g = window.__preview.game._game; g.hud.failScreen(null); g.passShown = false; g.passResult = null; g.failInfo = null; if (g.runner.busy) g.runner.quit(); }); await P.frames(3);
  }
  await P.ctx.close();
}

try {
  if (PARTS.includes('proof')) await partProof();
  if (PARTS.includes('title')) await partTitle();
  if (PARTS.includes('open')) await partOpen();
  if (PARTS.includes('clock')) await partClock();
  if (PARTS.includes('pics')) await partPics();
  check('no page errors', report.errors.length === 0, report.errors.slice(0, 6));
} catch (e) { failed = true; console.error('FAIL', e); report.crash = String(e && e.stack || e); } finally {
  report.seconds = Math.round((Date.now() - T0) / 1000); save(); await browser.close(); server.close();
}
console.log(`${failed ? 'REVIEW1: FAILED' : 'REVIEW1: DONE'} (${report.shots.length} pictures, ${report.seconds} s)`);
process.exit(failed ? 1 : 0);
