// A player who has never seen the game answers five questions at any moment, without a menu: which mission is this, what do I do
// now, where, how (which button), how far am I?  (src/ui/goal_card.js, src/game/goal_say.js; the owner, 30 December.)
// A phone's screen (800 x 360, touch; the card again at 640 x 360 and in Hindi):
//   roam   "Next mission" keeps its name on the screen; "?" opens the card (go there and start it, where, how) and turns the view
//          to it; the arrow points there
//   start  a mission's first goal opens the card by itself: chapter n of 18, step 1 of n, do, where, how, the map; a tap shuts it
//   goal   the goal line has the mission and the step over it, the way of doing it under it, and the arrow; behind him the arrow
//          is at the edge of the ring, pointing back; "?" turns the view there
//   idle   no headway for 40 s: the card comes by itself, once; the "?" glows
//   done   a goal that is done says so, and the next goal's step is one more
//   pause  the pause menu has the mission, the step, do, where, how, and "What now?"
//   fit    nothing of it leaves the screen, lies over a button or is cut; "?" is a 44 px target
//   cd preview && npm run build && node test_goal_card.mjs      Env: CARD_PARTS=roam,mission
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { knownParts } from './part_names.mjs'; knownParts('CARD_PARTS', ['roam', 'mission']);
const require = createRequire(import.meta.url);
let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'goal_card'); fs.mkdirSync(OUT, { recursive: true });
const PARTS = new Set((process.env.CARD_PARTS || 'roam,mission').split(',')), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0, good = 0; const check = (name, ok, more) => { if (ok) good++; else bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok || more === undefined ? '' : ' ' + JSON.stringify(more).slice(0, 700)}`); };
const server = await serve(Number(process.env.PORT || 0)), port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ua = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36';
let page, E, errors = [];
const open = async (q) => {
  if (page) await page.context().close();
  const ctx = await browser.newContext({ viewport: { width: 800, height: 360 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: ua });
  page = await ctx.newPage(); page.setDefaultTimeout(240000); page.on('pageerror', (e) => errors.push(String(e))); E = (f, a) => page.evaluate(f, a);
  await page.goto(`http://127.0.0.1:${port}/?q=phone${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length) && window.__preview.goal, null, { timeout: 400000 });
};
const frames = async (k = 4) => { const f = await E(() => window.__preview.frames); await page.waitForFunction((x) => window.__preview.frames >= x, f + k, { timeout: 240000 }); };
const shot = async (n) => { await page.screenshot({ path: path.join(OUT, n + '.png'), timeout: 240000 }); };
const until = async (what, f, ms = 60000) => { const end = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > end) { console.log('  (waited in vain: ' + what + ')'); return null; } await sleep(200); } };
const S = () => E(() => ({ ...window.__preview.goal.state(), tell: window.__preview.goal.tell() }));
const card = () => E(() => { const c = document.getElementById('goal-card'); if (!c.classList.contains('on')) return null; const q = (s) => (c.querySelector(s) ? c.querySelector(s).textContent.trim() : ''); const m = c.querySelector('canvas'); return { head: q('small'), title: q('h2'), do: q('.do span'), where: q('.wh span'), how: q('.hw span'), map: m.style.display !== 'none' && m.getContext('2d').getImageData(150, 150, 1, 1).data[3] > 0 }; });
const lit = (sel) => E((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, l: r.left, t: r.top, r: r.right, b: r.bottom, text: e.textContent.replace(/\s+/g, ' ').trim(), head: getComputedStyle(e, '::before').content.replace(/^"|"$/g, '') }; }, sel);
const tap = async (sel) => { const b = await lit(sel); if (!b) return false; await page.touchscreen.tap(b.x, b.y); await sleep(150); return true; };
// inside the screen, over no button, no line cut
const fit = async (name) => {
  const r = await E(() => {
    const vis = (e) => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }), box = (e) => e.getBoundingClientRect(), out = [];
    const mine = [...document.querySelectorAll('#goal-card.on, .g-objective.on, .g-next.on, .gg-how.on, .gg-done.on')].filter(vis), btn = [...document.querySelectorAll('#hero-ui .hc-btn.on, .ui-pausebtn, #hero-ui .pt-tbtn')].filter((e) => { for (let x = e; x; x = x.parentElement) if (Number(getComputedStyle(x).opacity) < 0.05) return false; return vis(e); });
    for (const m of mine) { const a = box(m); if (a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight) out.push(`${m.className || m.id} off the screen`); for (const b of btn) { const c = box(b); if (Math.min(a.right, c.right) - Math.max(a.left, c.left) > 1 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 1) out.push(`${m.className || m.id} over ${b.textContent.trim() || b.className}`); } }
    for (const e of document.querySelectorAll('#goal-card.on :is(small, h2, p span)')) if (vis(e) && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push('cut: ' + e.textContent);
    return out; });
  check(`${name}: on the screen, over no button, nothing cut`, !r.length, r);
};
const target = async (name) => { const r = await E(() => { const q = [...document.querySelectorAll('.gg-q')].find((x) => x.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })); if (!q) return null; const b = q.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, hit = (dx, dy) => { const e = document.elementFromPoint(x + dx, y + dy); return !!e && e.closest('.gg-q') === q; }; return { w: b.width, left: hit(-21, 0), right: hit(21, 0), up: hit(0, -21), down: hit(0, 21) }; }); check(`${name}: "?" takes a thumb (44 px)`, !!r && r.left && r.right && r.up && r.down, r); };
const turnAway = () => E(() => { const g = window.__preview.game._game, a = g.goalCard.at, s = g.state, p = g.sceneOf(g.goalCard.aim(a)); s.camYaw = Math.atan2(p.x - s.pos.x, p.z - s.pos.z) + Math.PI; s.yaw = s.camYaw; });

try {
  if (PARTS.has('roam')) {
    await open(''); await frames(6);
    let s = await until('the next mission', async () => { const x = await S(); return x.tell && x.tell.kind === 'next' && x; });
    check('roam: the way to the next mission is told', !!s && !!s.tell.title && /^Chapter 1 of 18$/.test(s.tell.chapter) && s.tell.where.length > 3 && s.tell.howHtml, s && s.tell);
    await sleep(8500); await frames(3); const nx = await lit('.g-next'); check('roam: its name stays on the screen (it was gone after 7 s)', !!nx && !!s && nx.text.includes(s.tell.title), nx);
    check('roam: "Next mission" stands over it', !!nx && /^Next mission/.test(nx.head), nx); await shot('1_roam'); await fit('roam'); { const o = await E(() => { const b = (q) => { const e = document.querySelector(q); return e && e.classList.contains('on') ? e.getBoundingClientRect() : null; }; const p = b('.gg-pin'), h = b('.gg-how'); return p && h ? p.top - h.bottom : null; }); check('roam: the arrow stands clear of the line that says how', o == null || o > 14, o); } await target('roam');
    check('roam: the radar shows the way there', await E(() => !document.getElementById('minimap').classList.contains('hm-off')));
    await turnAway(); await frames(4); s = await S(); check('roam: behind him the arrow points back', !!s.pin && !s.pin.seen && Math.abs(s.pin.rot) > 2.3, s.pin); await shot('2_roam_behind');
    await tap('.gg-q'); await frames(3); let c = await card(); check('roam: "?" opens the card', !!c && /^Next mission · Chapter 1 of 18/.test(c.head) && c.do && c.where && c.how, c);
    s = await until('the view turned there', async () => { await frames(2); const x = await S(); return x.pin && (x.pin.seen || Math.abs(x.pin.rot) < 0.3) && x; }, 20000); check('roam: and the view turns to it', !!s && (s.pin.x > 200 && s.pin.x < 600), s && s.pin);          // (the goal's mark behind the card: then the arrow by the hero points straight on) await shot('3_roam_card'); await fit('roam, the card');
    await tap('#goal-card'); await frames(2); check('roam: a tap shuts it', !(await card()));
    // one card after the other, and nothing half under it (30 Dec: "You are Bhanu" lay over the card of the race, the card over the round map)
    await page.setViewportSize({ width: 640, height: 360 }); await frames(3); await E(() => window.__preview.goal.open('ask')); await sleep(900); await frames(2);
    const over = await E(() => { const c = document.getElementById('goal-card').getBoundingClientRect(), m = document.getElementById('minimap'), r = m.getBoundingClientRect(); return { seen: m.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }), over: Math.min(c.right, r.right) > Math.max(c.left, r.left) + 1 && Math.min(c.bottom, r.bottom) > Math.max(c.top, r.top) + 1 }; }); check('the card and the round map do not lie over each other', !(over.seen && over.over), over); await shot('3b_small');
    const both = await E(async () => { const C = document.getElementById('goal-card'), who = document.querySelector('.hs-card'); who.classList.add('on'); let n = 0, tot = 0; const t0 = performance.now(); while (tot < 6 && performance.now() - t0 < 60000) { await new Promise((r) => setTimeout(r, 100)); if (performance.now() - t0 < 2500) continue; tot++; if (C.classList.contains('on') && document.querySelector('.hs-card.on')) n++; } who.classList.remove('on'); return { n, tot }; }); check('who he is now and the goal are told one after the other', both.tot > 5 && !both.n, both);
    await page.setViewportSize({ width: 800, height: 360 }); await frames(3);
  }
  if (PARTS.has('mission')) {
    await open('&mission=ch01_school_of_arms');          // (the robot is made below: one from the address would play on before we can hold it)
    // the robot plays to the first deed, then stands still; at("place_bird") goes on to that goal
    await page.waitForFunction(() => window.__preview.game && window.__preview.game.autopilot); await E(() => {
      const g = window.__preview.game._game, a = window.__preview.game.autopilot({ simPerFrame: 1 }); window.__want = 'beat_bullies';
      // (he is held between two steps, before the robot acts on the goal: at the start of a frame was too late, he was through with it in one)
      const ap = g.autopilot, act = ap.decide.bind(ap), fr = ap.frame.bind(ap); window.__seen = [];
      ap.decide = (dt) => { const id = window.__want, r = g.runner; if (id && r.state === 'stage' && r.tracker.active.some((x) => x.def.id === id && x.state === 'active')) { if (g.hud.objId === id && !g.cine && g.hud.render.objective) { window.__want = null; a.pause(true); } return; } act(dt); };
      ap.frame = (dt) => { const w = `${g.runner.state} ${g.hud.objId}`; if (window.__seen.at(-1) !== w) window.__seen.push(w); if (ap.paused) ap.renderLeft = 6; fr(dt); }; window.__at = (id) => { window.__want = id; a.pause(false); };
    });
    const at = async (id, ms = +(process.env.AT_MS || 400000)) => { const v = await until('the goal ' + id, () => E((x) => window.__preview.game._game.hud.objId === x && window.__preview.game._game.autopilot.paused, id), ms); if (!v) { console.log('  ' + JSON.stringify(await E(() => { const g = window.__preview.game._game, r = g.runner; return { obj: g.hud.objId, state: r.state, paused: g.autopilot.paused, cine: !!g.cine, talk: r.dialogue && r.dialogue.current, frames: window.__preview.frames, seen: window.__seen, want: window.__want, goal: r.tracker && r.tracker.active && r.tracker.active.map && r.tracker.active.map((o) => o.def && o.def.id) }; }))); await shot('stuck'); } return v; };
    check('mission: the robot is at the first goal', !!(await at('beat_bullies')));
    let c = await until('the card of the start', card, 90000), s = await S(); await frames(3); await shot('4_start');
    check('start: the card comes by itself at the first goal', !!c && s.log.some((x) => /^start ch01_school_of_arms/.test(x)), { c, log: s.log });
    check('start: which mission, which chapter, how far', !!c && c.title === 'The School of Arms' && /^Chapter 1 of 18 · Step 1 of [4-9]$/.test(c.head), c);
    check('start: what, where, how', !!c && /^Knock both bullies/.test(c.do) && /\d\sm · /.test(c.where) && c.how.length > 8, c); await fit('start');
    await tap('#goal-card'); await frames(3); check('start: a tap shuts it', !(await card()));
    // (the first goal is a fight at arm's length: the arrow, the map and the long way are looked at with the next one, the walk with the bows)
    await E(() => window.__at('deliver_bows')); check('mission: the robot is at the second goal', !!(await at('deliver_bows'))); await frames(4); await E(() => window.__preview.goal.open('ask')); c = await until('the card with its map', async () => { const x = await card(); return x && x.map && x; }, 20000); check('goal: far off the card has a map', !!c && /^Carry the bows/.test(c.do), c); await tap('#goal-card'); await frames(3);
    // a mission with a long story line: the card still ends above the buttons
    const low = await E(() => { const d = window.__preview.game._game.runner.ctx.def, was = d.summary; d.summary = { en: 'Someone broke your axle pin. Take it back, then win the chariot race.', hi: 'x' }; window.__preview.goal.open('start'); const c = document.getElementById('goal-card'), o = { bottom: c.getBoundingClientRect().bottom, h: innerHeight, why: c.querySelector('.why').textContent }; d.summary = was; window.__preview.goal.close(); return o; });
    check('start: with a long story line the card stays above the buttons', low.bottom <= low.h * 0.5 + 1 && low.why.length < 40, low);
    const o = await lit('.g-objective'); check('goal: the mission and the step stand over the goal', !!o && /^The School of Arms · Step 2 of \d/.test(o.head) && /^Carry the bows/.test(o.text), o);
    const how = await until('the way of doing it', () => lit('.gg-how.on'), 8000); check('goal: one line says how', !!how && how.text.length > 8, how || (await S())); await shot('5_goal'); await fit('goal'); await target('goal');
    s = await S(); check('goal: an arrow with the metres', !!s.pin && s.tell.at.m > 5, s); await turnAway(); await frames(4); s = await S(); check('goal: behind him the arrow points back, inside the screen', !!s.pin && !s.pin.seen && Math.abs(s.pin.rot) > 2.3 && s.pin.y < 340, s.pin); await shot('6_behind');
    await tap('.gg-q'); s = await until('the view turned', async () => { await frames(2); const x = await S(); return x.pin && x.pin.there && x; }, 20000); check('goal: "?" turns the view to it', !!s, s ? s.pin : (await S()).pin); await shot('7_asked'); await tap('#goal-card'); await frames(2);
    s = await until('the gem', async () => { await frames(2); const x = await S(); return x.pin && x.pin.seen && x; }, 8000); check('goal: the card shut, the gem stands there', !!s, s ? s.pin : (await S()).pin);          // (under the open card it is an arrow: no mark over a card)
    // no headway
    await E(() => window.__preview.goal.idle(45)); c = await until('the card by itself', card, 20000); s = await S(); check('idle: after 40 s without headway the card comes by itself', !!c && s.log.some((x) => /^idle /.test(x)), { c, log: s.log }); await tap('#goal-card'); await frames(4); await sleep(500);
    await E(() => window.__preview.goal.idle(45)); await frames(6); check('idle: only once for a goal; then the "?" glows', !(await card()) && !!(await lit('.g-objective .gg-q.call')), { card: await card(), q: await E(() => [...document.querySelectorAll('.gg-q')].map((x) => x.className + ' ' + x.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }))), s: await S() });
    // Hindi and a small phone
    for (const [w, h] of [[640, 360], [800, 360]]) { await page.setViewportSize({ width: w, height: h }); await E((hi) => { window.__preview.ui.profiles.setSetting('language', hi ? 'hi' : 'en'); window.__preview.game._game.hud.setLang(hi ? 'hi' : 'en'); window.__preview.game._game.relabel(); }, h === 360 && w === 800); await frames(4); await E(() => window.__preview.goal.open('ask')); await frames(3); await sleep(400); c = await card(); await shot(`8_card_${w}${w === 800 ? '_hi' : ''}`); check(`${w} x ${h}${w === 800 ? ', Hindi' : ''}: the card`, !!c && !!c.do && (w !== 800 || /[\u0900-\u097f]/.test(c.do + c.how) && /[\u0900-\u097f]/.test(c.head)), c); await fit(`${w} x ${h}`); await tap('#goal-card'); await frames(2); await fit(`${w} x ${h}, the goal line`); }
    await E(() => { window.__preview.ui.profiles.setSetting('language', 'en'); window.__preview.game._game.hud.setLang('en'); window.__preview.game._game.relabel(); });
    // the pause menu
    await tap('.ui-pausebtn'); await sleep(700); const pz = await E(() => { const q = (k) => document.querySelector(`[data-ui="${k}"]`)?.textContent.trim() || ''; const b = document.querySelector('[data-ui="pause_goal"]'), r = b && b.closest('.pz-info').getBoundingClientRect(); return { all: b ? b.textContent : '', m: q('pause_mission'), do: q('pause_do'), where: q('pause_where'), how: q('pause_how'), help: q('goal_help'), in: !!r && r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth }; }); await shot('9_pause');
    check('pause: the mission, the step, do, where, how', pz.m === 'The School of Arms' && /Step 2 of/.test(pz.all) && /^Carry the bows/.test(pz.do) && pz.where && pz.how && pz.in, pz);
    await E(() => document.querySelector('.pz-list [data-ui="goal_help"]').click()); await sleep(300); check('pause: "What now?" goes back and shows the card', !!(await until('the card', card, 20000))); await tap('#goal-card');
    // how he gets to the next mission: the ring's words only where he can see it, and he does not 'walk' on a horse
    { const ways = await E(() => { const c = window.__preview.game._game.goalCard || window.__preview.game._game.gcard; if (!c) return null; const n = { kind: 'next' }, mt = c.h.mount, was = Object.getOwnPropertyDescriptor(mt, 'riding'), ride = (v) => { try { Object.defineProperty(mt, 'riding', { value: v, configurable: true, writable: true }); } catch { mt.riding = v; } }, o = { near: c.way(n, { m: 40 }), mid: c.way(n, { m: 150 }), far: c.way(n, { m: 3000 }) }; ride(true); o.riding = c.way(n, { m: 3000 }); o.job = c.way({ kind: 'job' }, { m: 500 }); if (was) Object.defineProperty(mt, 'riding', was); else delete mt.riding; return o; });
      check('far from the ring nobody is told to stand in it, and a rider rides', ways && ways.near === 'start' && ways.mid === 'walk' && /^(ride|walk)$/.test(ways.far) && ways.riding === 'ride_to' && ways.job === 'ride_to', ways); }
    // done, and the next
    // (the sign stands for 1.9 s: on a busy machine a look now and then can miss it, so every time it comes on is written down)
    await E(() => { const d = document.querySelector('.gg-done'); window.__signs = []; new MutationObserver(() => { if (d.classList.contains('on')) { const r = d.getBoundingClientRect(); window.__signs.push({ text: d.textContent.trim(), w: r.width, h: r.height, x: r.x, y: r.y }); } }).observe(d, { attributes: true, attributeFilter: ['class'] }); });
    await E(() => window.__at('place_bird')); let said = null; const gone = until('done', async () => { said = (await E(() => window.__signs.find((q) => q.w > 40 && q.h > 10 && q.y >= 0) || null)) || null; return said; }, 120000); check('done: a goal that is done says so', !!(await gone) && /^Done/.test(said.text), said); if (said) { await E(() => { document.querySelector('.gg-done').classList.add('on'); }); await shot('10_done'); await E(() => { document.querySelector('.gg-done').classList.remove('on'); }); }          // (it is gone before a slow picture is taken: put up again for it)
    await at('place_bird'); await frames(3); s = await S(); await shot('11_next'); check('next: the step goes up, sneaking is told with its button', s.tell.step.n === 4 && s.tell.how === 'hide' && /Sneak/.test(s.tell.howHtml), s.tell);
    check('next: the Sneak button is lit the first time', s.lit === 'crouch' || (await E(() => window.__preview.game._game.c.heroControls.moves.crouch)), s.lit);
  }
} catch (e) { check('the test ran to its end', false, String(e).slice(0, 400)); await shot('error').catch(() => {}); }
check('no page errors', !errors.length, errors.slice(0, 3)); await browser.close(); server.close();
console.log(bad ? `FAILED: ${bad} of ${good + bad} checks` : `PASSED: ${good} checks`); process.exit(bad ? 1 : 0);
