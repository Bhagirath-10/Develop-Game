// The road is free while he rides, drives or fights on a phone (src/ui/road_view.js; the owner's pictures of 31 December: the mission's name, a goal
// of two lines, the clock and a hint stood in the middle of the picture, over the road, the people who cross and the next turn).
//   rules   without a browser: when the words go to the top edge, and what the short goal says (all missions, both languages)
//   drive   the race of "A King Before Sunset" at 800x360, 640x360, 915x412, English and Hindi: how much of the middle of the screen is free of words,
//           the goal in one line with its metres, the clock beside the map, a hint gone after a few seconds, "?" and a stop bring the whole goal back;
//           the same moment with the words where they stood before (the counter-proof)
//   ride    his own horse on the way to the next mission
//   fight   men before him in the lane: no word on the nearest foe
//   cd preview && npm run build && node test_road_view.mjs      Env: ROAD_PARTS=rules,drive,ride,fight      Pictures: out/road_view/
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { roadGoal, shortObjective } from './src/game/subpages.js';
import { viewOf } from './src/ui/road_view.js';
import { knownParts } from './part_names.mjs'; const ALL = ['rules', 'drive', 'ride', 'fight']; knownParts('ROAD_PARTS', ALL);
const PARTS = new Set((process.env.ROAD_PARTS || ALL.join(',')).split(','));
let bad = 0, good = 0; const check = (name, ok, more) => { if (ok) good++; else bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${more === undefined ? '' : ' ' + JSON.stringify(more).slice(0, 900)}`); };
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'road_view');

if (PARTS.has('rules')) {
  const no = { why: null, t: 0 }, s = (o) => ({ seated: false, speed: 0, fight: false, choice: false, ...o });
  check('on foot nothing moves', viewOf(s({ speed: 5 }), no, 0).why === null); check('he rides off', viewOf(s({ seated: true, speed: 2 }), no, 0).why === 'road'); check('he sits still', viewOf(s({ seated: true }), no, 0).why === null);
  const on = { why: 'road', t: 1000 }; check('a slow corner is no stop', viewOf(s({ seated: true, speed: 0.8 }), on, 1100).why === 'road'); check('nor is one second', viewOf(s({ seated: true }), on, 2000).why === 'road'); check('he stands: the whole goal', viewOf(s({ seated: true }), on, 2600).why === null); check('he is off: at once', viewOf(s({}), on, 1100).why === null);
  check('a fight', viewOf(s({ fight: true }), no, 0).why === 'fight'); check('one blow apart is still the fight', viewOf(s({}), { why: 'fight', t: 0 }, 1000).why === 'fight'); check('a question is never small', viewOf(s({ seated: true, speed: 4, choice: true }), on, 1100).why === null);
  const len = (x) => [...x].filter((c) => !/\p{M}/u.test(c)).length, say = (t, k = 32) => roadGoal(t, (x) => len(x) <= k);
  for (const [t, want] of [['Race to the market before the sun sets!', 'Race to the market'], ['The sun sinks! Race back to the arena gate', 'Race back to the arena gate'], ['Palace grooms! Knock them down (8)', 'Knock them down (8)'], ['Go to the west gate. The Pandavas are leaving.', 'Go to the west gate.'], ['Drive! Break out of the lane', 'Drive! Break out of the lane'], ['Follow the big brahmin. He looks back: stand still!', 'Follow the big brahmin.'], ['सूरज डूब रहा है! रंगभूमि के द्वार लौटिए', 'रंगभूमि के द्वार लौटिए']]) check(`short: ${t}`, say(t, /सू/.test(t) ? 22 : 32) === want, say(t, /सू/.test(t) ? 22 : 32));
  const M = path.join(HERE, '../game/missions'); let n = 0, whole = 0; const empty = [], long = [];
  for (const f of fs.readdirSync(M).filter((x) => /\.json$/.test(x))) for (const st of JSON.parse(fs.readFileSync(path.join(M, f))).stages || []) for (const o of st.objectives || []) if (o.hud) for (const l of ['en', 'hi']) { if (!o.hud[l]) continue; n++; const w = shortObjective(o.hud[l]), r = say(w, 36); if (r === w) whole++; if (r.split(/\s+/).length < 2 && w.split(/\s+/).length > 1) empty.push([f, w, r]); if (len(r) > 36) long.push([f, w, r]); }
  check('every goal of the game has a short line of two words or more', n > 2000 && !empty.length, { n, whole, empty: empty.slice(0, 5) }); check('nine of ten fit into 36 letters (the rest end in dots)', long.length < n * 0.1, { long: long.length, n });
}
if (![...PARTS].some((p) => p !== 'rules')) { console.log(bad ? `FAILED: ${bad}` : `all ${good} checks passed`); process.exit(bad ? 1 : 0); }

const { serve } = await import('./serve.mjs'); const require = createRequire(import.meta.url); let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
fs.mkdirSync(OUT, { recursive: true }); const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), server = await serve(0), port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), ua = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36';
let page, E; const errors = [];
const open = async (q) => {
  if (page) await page.context().close(); const ctx = await browser.newContext({ viewport: { width: 800, height: 360 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: ua }); page = await ctx.newPage(); page.setDefaultTimeout(240000); page.on('pageerror', (e) => errors.push(String(e).slice(0, 300))); E = (f, a) => page.evaluate(f, a);
  await page.goto(`http://127.0.0.1:${port}/?q=low${q}`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length) && window.__preview.road, null, { timeout: 600000 });
  await E(() => {
    const vis = (e) => { for (let x = e; x; x = x.parentElement) if (Number(getComputedStyle(x).opacity) < 0.05) return false; return e.checkVisibility({ checkVisibilityCSS: true }); };
    const WORDS = '.g-objective.on, .g-next.on, .gg-how.on, .g-hint.on, .g-warning.on, .g-toastline, .g-timers > div, .g-jobstat.on, .g-archery.on, .g-way2.on, .g-teaser.on, .gg-done.on, .hc-wpn, .g-carry.on, .g-clue.on, .fx-stamp.on > *, #labels > *, .hs-card.on, #goal-card.on, .g-feedline';
    const box = (e) => { const r = e.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), k: (e.className || e.id || '').toString().split(' ')[0], s: e.textContent.replace(/\s+/g, ' ').trim().slice(0, 70) }; };
    // the middle: where the road, those who cross it and the next turn are.  How many of a hundred points in it have no word over them
    window.__road = {
      words: () => [...document.querySelectorAll(WORDS)].filter((e) => vis(e) && e.getBoundingClientRect().width > 2 && e.textContent.trim()).map(box),
      free: () => { const W = innerWidth, H = innerHeight, B = window.__road.words(); let n = 0, ok = 0; for (let x = 0.24 * W; x <= 0.76 * W; x += 4) for (let y = 0.2 * H; y <= 0.78 * H; y += 4) { n++; if (!B.some((b) => x > b.l && x < b.r && y > b.t && y < b.b)) ok++; } return { free: Math.round((1000 * ok) / n) / 10, over: B.filter((b) => b.r > 0.24 * W && b.l < 0.76 * W && b.b > 0.2 * H && b.t < 0.78 * H).map((b) => `${b.k} ${b.l},${b.t}-${b.r},${b.b} ${b.s}`) }; },
      // words that lie on each other, on a button, on the map or out of the screen, or are cut without dots
      clash: () => { const B = window.__road.words().filter((b) => b.k !== 'label'), out = [], hit = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1; const K = [...document.querySelectorAll('#hero-ui .hc-btn.on, .ui-pausebtn, #minimap, #hero-ui .hc-bars')].filter(vis).map(box); B.forEach((a, i) => { if (a.l < 0 || a.t < 0 || a.r > innerWidth || a.b > innerHeight) out.push(a.k + ' off the screen'); for (const b of B.slice(i + 1)) if (hit(a, b)) out.push(`${a.k} on ${b.k}`); for (const b of K) if (hit(a, b)) out.push(`${a.k} on the button ${b.k} ${b.s}`); }); return out; },
      goal: () => { const o = document.querySelector('.g-objective.on, .g-next.on'); if (!o || !vis(o)) return null; const t = o.querySelector('.t'), d = o.querySelector('.d'), r = document.createRange(); r.selectNodeContents(t); const q = o.querySelector('.gg-q').getBoundingClientRect(); return { ...box(o), rows: new Set([...r.getClientRects()].map((b) => Math.round(b.top / 4))).size, text: t.textContent, m: d.textContent, mShown: d.getBoundingClientRect().right <= o.getBoundingClientRect().right + 1 && d.getBoundingClientRect().width > 4, head: getComputedStyle(o, '::before').content, cut: t.scrollWidth > t.clientWidth + 1, q: [Math.round(q.width), Math.round(q.height)] }; },
      clock: () => { const e = document.querySelector('.g-timers > div'); if (!e || !vis(e)) return null; const m = document.getElementById('minimap').getBoundingClientRect(); return { ...box(e), map: [Math.round(m.left), Math.round(m.top), Math.round(m.right), Math.round(m.bottom)] }; },
      body: () => document.body.className.split(' ').filter((c) => /^view-/.test(c)).join(' '),
    };
  });
};
const frames = async (k = 4) => { const f = await E(() => window.__preview.frames); await page.waitForFunction((x) => window.__preview.frames >= x, f + k, { timeout: 240000 }); };
const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png'), timeout: 240000 });
const until = async (what, f, ms = 240000) => { const end = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > end) { console.log('  (waited in vain: ' + what + ')'); return null; } await sleep(150); } };
const R = (k) => E((x) => window.__road[x](), k), lang = (l) => E((x) => window.__preview.game._game.hud.setLang(x), l);
// he keeps the reins as the test wants them: the robot has brought him onto the car, from there on he goes round and round at a trot
const hold = (v) => E((x) => { window.__go = x; const h = window.__preview.game._game.c.heroControls; if (!window.__goT) window.__goT = setInterval(() => { const c = h.mount.driving ? h.mount.chariot : h.mount.riding ? h.mount.horse : null; if (!c || window.__go == null) return; h.mount.gait = window.__go ? 2 : 0; if (window.__go) { c.speed = Math.max(c.speed, 3); } else c.speed = 0; }, 30); }, v);

if (PARTS.has('drive')) {
  // (the robot drives as in test_arms_look.mjs; as soon as he is well under way the world is held, and he "drives" on the spot for the pictures)
  await open('&mission=ch02_karnas_challenge'); const began = await E(async () => {
    const G = window.__preview.game, g = G._game; for (let i = 0; i < 90 && !g.runner.ctx; i++) { G.army().start('ch02_karnas_challenge'); await new Promise((r) => setTimeout(r, 1000)); }
    const st = g.runner.ctx.def.stages.find((x) => x.id === 'fetch_rites'); st.fail = []; st.objectives[0].params.crossers = null; G.teleport('loc_arena_gate'); G.army().jump('fetch_rites'); g.sys.hpFloor = 60; const ap = G.autopilot({ simPerFrame: 0.2, realMsPerFrame: 60, honest: true }), step = g.step.bind(g); let t = 0;
    g.step = (dt) => { step(dt); if (window.__held) return; const m = g.c.heroControls.mount, far = parseInt((document.querySelector('.g-objective .d') || {}).textContent?.replace(/\D+/g, '') || '0', 10); t = m.driving && m.chariot.speed > 2.5 && !g.cine && !g.sys.dark && /market/.test(g.hud.render.objective || '') && far > 25 ? t + dt : 0; if (m.driving) (window.__seen = window.__seen || []).push(`${far} m, ${m.chariot.speed.toFixed(1)} m/s${g.cine ? ' cine' : ''}${g.sys.dark ? ' dark' : ''} ${g.hud.render.objective}`); if (t > 0.9) { window.__held = true; ap.pause(true); } };
    return g.runner.ctx && g.runner.ctx.stageId; });
  const on = await until('he drives', () => E(() => window.__held || /passed|failed|softlock/.test(window.__preview.game.autopilot().status().status)), 900000); check('drive: he is on the car and goes', on === true, { began, st: await E(() => { const s = window.__preview.game.autopilot().status(); return { why: s.why, st: s.status, seen: (window.__seen || []).filter((x, i) => i % 40 === 0).slice(0, 12) }; }) });
  await E(() => { setInterval(() => window.__preview.game.autopilot().render(6), 40); window.__preview.game._game.hud.showTimer('rites_late', 'late', 143); }); await hold(1);
  await page.setViewportSize({ width: 800, height: 360 }); await until('the line is at the edge', () => E(() => window.__road.body().includes('view-road') && !!window.__road.goal()), 120000); await sleep(1500);
  await E(() => { const g = window.__preview.game._game, t = g.hud.render.objective; g.hud.setObjective('', null); g.hud.setObjective(t, 'drive_store'); }); await sleep(700); await frames(2); check('drive: a new goal stands there whole', /view-new/.test(await R('body')) && (await R('goal'))?.text === 'Race to the market before the sun sets!', { b: await R('body'), g: await R('goal') }); await shot('drive_new_800');
  for (const [w, h] of [[800, 360], [640, 360], [915, 412]]) for (const l of ['en', 'hi']) {
    const T = `drive ${w}x${h} ${l}`; await page.setViewportSize({ width: w, height: h }); await lang(l);
    await E((x) => { const g = window.__preview.game._game, o = g.runner.ctx.stage.objectives[0]; g.hud.setObjective(g.text(o.hud), o.id); g.hud.showHint(''); g.hud.toastBox.textContent = ''; for (const t of g.runner.ctx.timers.values()) { t.left = 143; t.running = true; } }, l); await sleep(5200); await frames(6);
    const b = await R('body'), f = await R('free'), g = await R('goal'), c = await R('clock'), x = await R('clash'); await shot(`drive_${w}_${l}`);
    check(`${T}: the words are at the edge`, /view-clear/.test(b) && /view-road/.test(b) && !/view-new/.test(b), b); check(`${T}: the middle of the screen is free (97 of 100; on the smallest phone 90)`, f.free >= (w < 700 ? 90 : 97), f);
    check(`${T}: the goal is one line at the top edge with its metres`, !!g && g.rows === 1 && g.b <= (w < 700 ? 100 : 48) && /\d/.test(g.m) && g.mShown && g.text.split(' ').length > 1, g); check(`${T}: "?" still takes a thumb`, !!g && g.q[0] >= 44 && g.q[1] >= 44, g && g.q);
    check(`${T}: the clock is small and by the map`, !!c && c.b - c.t <= 26 && (c.r <= c.map[0] + 2 ? c.map[0] - c.r < 24 && c.b < c.map[3] + 8 : c.t >= c.map[3] && c.t - c.map[3] < 50), c); check(`${T}: nothing lies on anything`, !x.length, x);
    await E((x) => window.__preview.game._game.hud.showHint(x === 'hi' ? 'लोग सड़क पार करते हैं। बचाकर चलाइए।' : 'People cross the street. Drive round them.', 8), l); await sleep(400); await frames(3); const fh = await R('free'), xh = await R('clash'); await shot(`drive_${w}_${l}_hint`);
    check(`${T}: with a hint the road is still free (90 of 100; on the smallest phone 82)`, fh.free >= (w < 700 ? 82 : 90) && (await E(() => document.querySelector('.g-hint').classList.contains('on'))), fh); check(`${T}: the hint lies on nothing`, !xh.length, xh); await sleep(4200); check(`${T}: the hint is gone after four seconds`, !(await E(() => document.querySelector('.g-hint').classList.contains('on'))));
    // the same moment as it was before
    await E((x) => { window.__preview.road.off(true); window.__preview.game._game.hud.showHint(x === 'hi' ? 'लोग सड़क पार करते हैं। बचाकर चलाइए।' : 'People cross the street. Drive round them.', 30); }, l); await sleep(600); await frames(3); const was = await R('free'); if (l === 'en' || w === 800) await shot(`before_${w}_${l}`); check(`${T}: the measure finds what the owner saw (counter-proof)`, was.free < 88 && was.free < fh.free - 6, { was: was.free, now: f.free, hint: fh.free, over: was.over }); await E(() => { window.__preview.road.off(false); window.__preview.game._game.hud.showHint(''); });
  }
  await page.setViewportSize({ width: 800, height: 360 }); await lang('en'); await sleep(600); await frames(3);
  { const q = await E(() => { const r = document.querySelector('.g-objective .gg-q').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }); await page.touchscreen.tap(q.x, q.y); await sleep(500); await frames(2); const card = await E(() => { const c = document.getElementById('goal-card'); return c.classList.contains('on') ? c.textContent.replace(/\s+/g, ' ') : null; }); check('drive: "?" brings the whole goal while he drives', !!card && /A King Before Sunset/.test(card) && /Race to the market before the sun sets!/.test(card), card); await shot('drive_asked'); await E(() => window.__preview.goal.close()); }
  await E(() => window.__preview.goal.open('start')); await sleep(2600); await frames(3); check('drive: a card that comes by itself does not stay over the road', !(await E(() => document.getElementById('goal-card').classList.contains('on'))));
  await hold(0); await sleep(2600); await frames(4); const g = await R('goal'); check('drive: he stops, and the whole goal is there again, with the mission and the step', !!g && /A King Before Sunset · Step \d+ of \d+/.test(g.head) && g.text === 'Race to the market before the sun sets!' && !/view-clear/.test(await R('body')), { g, b: await R('body') }); await shot('drive_stopped'); await hold(1); await sleep(900);
}

if (PARTS.has('ride')) {
  await open(''); const up = await until('on his horse', () => E(() => { const h = window.__preview.game._game.c.heroControls, x = h.mount.horse; if (!x) { h.mount.whistle(); return false; } if (!h.mount.riding && x.state !== 'coming') { x.pos.copy(h.state.pos).add({ x: 1.2, y: 0, z: 0 }); h.mount.mount(); } return h.mount.riding; }), 300000);
  check('ride: he sits on his horse', !!up); await hold(1); await sleep(5600); await frames(6);
  for (const [w, h] of [[800, 360], [640, 360]]) { await page.setViewportSize({ width: w, height: h }); await sleep(900); await frames(4); const b = await R('body'), f = await R('free'), g = await R('goal'), x = await R('clash'); await shot(`ride_${w}`); check(`ride ${w}: the way to the next mission is one line at the edge`, /view-road/.test(b) && !!g && g.rows === 1 && /\d/.test(g.m) && g.mShown, { b, g }); check(`ride ${w}: the middle is free (97 of 100; on the smallest phone 88)`, f.free >= (w < 700 ? 88 : 97), f); check(`ride ${w}: nothing lies on anything`, !x.length, x); }
  await hold(0); await sleep(2600); await frames(3); const g = await R('goal'); check('ride: he stands, and it is whole again', !!g && /Next mission/.test(g.head), g);
}

if (PARTS.has('fight')) {
  await open('&mission=ch02_karnas_challenge'); await E(async () => { const G = window.__preview.game, g = G._game; for (let i = 0; i < 90 && !g.runner.ctx; i++) { G.army().start('ch02_karnas_challenge'); await new Promise((r) => setTimeout(r, 1000)); } const s = g.runner.ctx.def.stages.find((q) => (q.objectives || []).some((o) => o.type === 'defeat')), l = s.objectives.find((o) => o.location) || { location: 'loc_arms_lane' }; try { G.teleport(l.location, 2); } catch { /* where he stands */ } window.__fs = s.id; G.army().jump(s.id); g.sys.hpFloor = 80; });
  // he turns to the nearest of them and stands: they come to him
  const on = await until('men before him', () => E(() => { const g = window.__preview.game._game, h = g.c.heroControls, f = window.__preview.game.army().foes()[0]; if (g.runner.dialogue.current && g.cine) g.bus.emit('SkipConversation', {}); if (!f) return false; if (f.d > 14) window.__preview.game.teleport(g.npcs.get(f.id).localId, 4); g.state.camYaw = g.state.yaw = f.yaw; return document.body.classList.contains('view-fight') && f.d < 8 && !g.cine; }), 420000); check('fight: men stand round him', !!on, await E(() => ({ foes: window.__preview.game.army().foes().slice(0, 3), stage: window.__fs, ctx: window.__preview.game._game.c.heroControls.ctxNow, body: document.body.className })));
  for (const [w, h] of [[800, 360], [640, 360]]) {
    await page.setViewportSize({ width: w, height: h }); await sleep(5000); check(`fight ${w}: no card lies over the fight`, !(await E(() => document.getElementById('goal-card').classList.contains('on'))));
    await E(() => { const g = window.__preview.game._game; g.hud.showHint('Keep them off your father.', 6); }); await sleep(300); await frames(3);
    { const gl = await R('goal'); check(`fight ${w}: what to do and how many are left can be read, nothing cut`, !!gl && !gl.cut && gl.text.split(' ').length > 2 && !/…/.test(gl.text) && gl.rows === 1 && /\d/.test(gl.m) && gl.mShown, gl); } const v = await E(() => { const g = window.__preview.game._game, B = window.__road.words().filter((b) => b.k !== 'label'), cam = g.camera, f = window.__preview.game.army().foes()[0], n = f && g.npcs.get(f.id); if (!n) return null; g.state.camYaw = f.yaw; const V = cam.position.clone().constructor, at = (y) => { const p = g.sceneOf(n.pos).clone(); p.y += y; p.project(cam); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, z: p.z }; }, a = at(1.8), b = at(0.1), half = Math.abs(b.y - a.y) * 0.22; return { d: f.d, box: [a.x - half, a.y, a.x + half, b.y].map(Math.round), on: B.filter((q) => a.z < 1 && q.r > a.x - half && q.l < a.x + half && q.b > a.y && q.t < b.y).map((q) => q.k + ' ' + q.s), free: window.__road.free(), body: window.__road.body() }; });
    await shot(`fight_${w}`); check(`fight ${w}: no word on the man before him`, !!v && !v.on.length, v); check(`fight ${w}: the middle is free with a hint (90 of 100; on the smallest phone 84)`, !!v && v.free.free >= (w < 700 ? 84 : 90), v && v.free); const x = await R('clash'); check(`fight ${w}: nothing lies on anything`, !x.length, x);
    await E(() => window.__preview.road.off(true)); await sleep(500); await frames(2); await shot(`fight_before_${w}`); await E(() => window.__preview.road.off(false)); await sleep(300);
  }
}
check('no page errors', !errors.length, errors); await browser.close(); server.close(); console.log(bad ? `FAILED: ${bad}` : `all ${good} checks passed`); process.exit(bad ? 1 : 0);
