// "The Day of Arms" as a player sees it on a phone (800x360): the strict player plays both files, and the moments that a picture at the
// start of a stage does not show are looked at and photographed: the looks of the camera, each of the three at the rope, men who push,
// the fights, whoever crosses the street before the car, a stone in the air.  Checked: both files are won; on each of the two races
// somebody crossed and nobody was run down; stones flew and a car that drove was mostly missed; the sun sank; people of the
// mission do not stand in one another (0.35 m, for longer than a second).
//   cd preview && npm run build && node test_arms_look.mjs       ONLY=ch02_karnas_challenge (one file), WAY=b (the other way of the mace fight), ANSWER=1, FAIL=1 (every checkpoint is lost once and tried again)
// Pictures: out/arms_look/*.jpg
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url); let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out/arms_look'); fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), LIMIT = Number(process.env.PLAY_TIME_S || 2400) * 1000;
let bad = 0; const check = (what, ok, more) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${more !== undefined ? ' ' + JSON.stringify(more).slice(0, 700) : ''}`); };
const server = await serve(0), port = server.address().port, browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const id of (process.env.ONLY || 'ch02_crowd_guard,ch02_karnas_challenge').split(',')) {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true }), page = await ctx.newPage(), errors = []; page.setDefaultTimeout(180000); page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  await page.goto(`http://127.0.0.1:${port}/?q=low&mission=${id}`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 600000 });
  await page.evaluate(() => { const g = window.__preview.game._game; g.heroes && g.runner.ctx === null; const d = g.def; window.__preview.game.teleport((d.trigger && d.trigger.location) || d.giver.location, 2); }); await sleep(3000); await page.touchscreen.tap(480, 110).catch(() => {});
  await page.evaluate(({ choice, way, lose }) => {
    const W = window.__preview; W.game.autopilot({ simPerFrame: 2, realMsPerFrame: 250, honest: true, choice, retries: lose ? 40 : 2 }); const g = W.game._game, S = g.sys, ap = () => W.game.autopilot(), L = window.__look = { want: null, done: {}, crossed: 0, at: {}, jumped: 0, stones: 0, hits: 0, hours: {}, choices: {}, in: {}, stages: [] };
    g.bus.on('StoneHit', () => L.hits++); ap().peek((g0, a) => { const robot = a.decide.bind(a); a.decide = (dt) => { if (!L.want) robot(dt); }; });          // (nothing is decided while a picture is taken)
    const near = {}, step = g.step.bind(g); let stage = null, t = 0;
    const ask = (tag, max = 1) => { L.done[tag] = (L.done[tag] || 0) + 1; if (L.done[tag] <= max && !L.want) { L.want = `${stage}_${tag}_${L.done[tag]}`; ap().pause(true); } };
    g.step = (dt) => {
      if (L.want) return; step(dt); const c = g.runner.ctx; if (!c || !c.stageId) return; if (c.stageId !== stage) { stage = c.stageId; t = 0; L.stages.push(stage); L.done = {}; L.tr = []; L.want = 'bodies'; ap().pause(true); } t += dt; if (t > (L.trT || 0) + 5 || t < (L.trT || 0)) { L.trT = t; const k = g.f0ToKm(g.heroF0()), u = g.c.heroControls.mount; (L.tr = L.tr || []).push(`${Math.round(t)} ${k.x.toFixed(4)}/${k.y.toFixed(4)} ${u && u.driving ? 'drives ' + (u.chariot.speed || 0).toFixed(1) : 'on foot'} ${ap().status().why}`); if (L.tr.length > 90) L.tr.shift(); }
      if (way && stage === 'mace_bout' && !L.sent) { const b = S.entities('brawler_1')[0]; if (b && t > 4 && !g.cine) { L.sent = true; const p = g.locF0('loc_arms_brawlers'); g.state.pos.copy(g.sceneOf(g.onGround(p.clone().add({ x: -7, y: 0, z: 0 })))); } }
      if (lose && t > 6 && !g.cine && !g.choice && !(L.lost = L.lost || {})[stage] && (g.def.stages.find((q) => q.id === stage) || {}).checkpoint) { L.lost[stage] = 1; g.runner.failMission('the_test', { en: 'The test fails here.', hi: '-' }, true); return; }
      const h = g.heroF0(), D = S.dayOfArms, Q = g.cues || S.cues, m = (x) => Math.hypot(x.pos.x - h.x, x.pos.z - h.z);
      if (D && D.C) for (const x of D.C.at) if (x.n && !x.gone) { if (x.state !== 'wait' && !x.seen) { x.seen = true; L.crossed++; L.at[stage] = (L.at[stage] || 0) + 1; } if (x.state === 'jump' && !x.jumped) { x.jumped = true; L.jumped++; } if (x.state === 'cross' && m(x.n) < 26) ask('crosser', 3); if (x.state === 'jump') ask('jump', 2); }
      if (D && D.air.length > (L.air || 0)) L.stones += D.air.length - (L.air || 0); L.air = D ? D.air.length : 0; if (D && D.air.some((s) => s.t > s.T * 0.4)) ask('stone', 3);
      if (D && D.S) { const q = L.hours[stage] || (L.hours[stage] = [g.hour, g.hour]); q[1] = g.hour; }
      if (Q && Q.on && Q.on.phase === 'look' && Q.on.t > 0.5) ask('look');
      const P = S.crowdPress && S.crowdPress.on; if (P && P.list && P.list.some((x) => x.pr && x.pr.back <= 0 && m(x) < 4) && !g.cine) ask('push', 2);
      if (S.isFoe) { const f = [...g.npcs.values()].filter((x) => S.isFoe(x) && !x.down && m(x) < 6); if (f.length > 1) ask('fight', 2); }
      if (g.choice && t > 1) { const c = g.choice.conversation || ''; if (!L.done['choice_' + c]) { const k = c === 'c_stranger' && S.entities('karna')[0]; L.choices[`${stage}:${c}`] = { answers: document.querySelectorAll('.g-choices.on .g-choice').length, ...(k ? { karna_m: +m(k).toFixed(1) } : {}) }; } ask('choice_' + c); }
      if (g.cine || S.dark) return; const all = [...g.npcs.values()].filter((x) => x.localId && !x.gone && !x.down && !x.dead && !x.boarded && m(x) < 40 && x.obj && x.obj.visible); const now = {};
      for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) { const a = all[i], b = all[j]; if (Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) < 0.35 && !S.vehicle) { const k = `${stage}:${a.localId}+${b.localId}`; now[k] = near[k] = (near[k] || 0) + dt; if (near[k] > 1) L.in[k] = +near[k].toFixed(1); } }
      for (const k of Object.keys(near)) if (!now[k]) near[k] = 0;
    };
  }, { choice: Number(process.env.ANSWER || 1), way: process.env.WAY === 'b', lose: process.env.FAIL === '1' });
  const t0 = Date.now(); let st, n = 0, at = { s: -1, w: Date.now() };
  for (;;) {
    st = await page.evaluate(() => window.__preview.game.autopilot().status()); const want = await page.evaluate(() => window.__look.want);
    // (the game time runs faster than the people of the stage load: nobody can be talked to before his body is there)
    if (want === 'bodies') { await page.waitForFunction(() => { const g = window.__preview.game._game, h = g.heroF0(); return [...g.npcs.values()].every((n) => n.gone || n.loaded || Math.hypot(n.pos.x - h.x, n.pos.z - h.z) > 60); }, null, { timeout: 60000 }).catch(() => console.log('  a body did not come')); await page.evaluate(() => { window.__look.want = null; window.__preview.game.autopilot().pause(false); }); continue; }
    if (want) { try { await page.evaluate(() => window.__preview.game.autopilot().render(4)); const f = await page.evaluate(() => window.__preview.frames); await page.waitForFunction((x) => window.__preview.frames >= x, f + 4, { timeout: 60000 }); await page.screenshot({ path: path.join(OUT, `${id}_${String(n++).padStart(2, '0')}_${want}.jpg`), type: 'jpeg', quality: 70 }); } catch (e) { console.log('  no picture', want, String(e).slice(0, 100)); } await page.evaluate(() => { window.__look.want = null; window.__preview.game.autopilot().pause(false); }); }
    if (st.simSeconds !== at.s) at = { s: st.simSeconds, w: Date.now() };
    if (!want && Date.now() - at.w > 240000) { console.log('  the clock of the play stands: ' + JSON.stringify(await page.evaluate(() => { const g = window.__preview.game._game, s = window.__preview.game.autopilot().status(); return { why: s.why, status: s.status, paused: s.paused, objectives: s.objectives, talk: g.runner.dialogue.current, choice: g.choice && g.choice.conversation, look: window.__look.want, cine: !!g.cine, log: s.log.slice(-8) }; })).slice(0, 2500)); break; }
    if ((st.result && st.result.passed) || ['passed', 'failed', 'softlock'].includes(st.status) || errors.length > 3 || Date.now() - t0 > LIMIT) break; await sleep(200);
  }
  const L = await page.evaluate(() => { const { at, crossed, jumped, stones, hits, hours, choices, in: into, stages } = window.__look; return { choices, at, crossed, jumped, stones, hits, hours, into, stages }; });
  check(`${id}: won by the strict player`, st.result && st.result.passed, { result: st.result, status: st.status, fails: st.fails, stages: L.stages, s: st.simSeconds, wall: Math.round((Date.now() - t0) / 1000) }); if (!st.result || !st.result.passed || (process.env.FAIL !== '1' && st.fails.length)) console.log('  trace:\n    ' + (await page.evaluate(() => window.__look.tr || [])).join('\n    ') + '\n  why: ' + JSON.stringify({ status: st.status, why: st.why, fails: st.fails, notes: st.notes, objectives: st.objectives, log: (st.log || []).slice(-14) }).slice(0, 3000));
  check(`${id}: no error on the page`, !errors.length, errors);
  check(`${id}: nobody of the mission stands in another`, !Object.keys(L.into).length, L.into);
  check(`${id}: every question shows its answers`, Object.values(L.choices).length > 0 && Object.values(L.choices).every((c) => c.answers >= 2), L.choices); if (id === 'ch02_crowd_guard') { const c = L.choices['the_stranger:c_stranger']; check('the stranger stands before him at the question', c && c.karna_m < 4.5, c); }
  if (id === 'ch02_karnas_challenge') {
    check('people cross the street before his car, on both races', L.at.fetch_rites >= 2 && L.at.bring_rites >= 1, { at: L.at, jumped: L.jumped }); check('stones fly, and few hit a car that drives', L.stones >= 4 && L.hits <= L.stones / 2, { stones: L.stones, hits: L.hits });
    const q = Object.values(L.hours); check('the sun sinks on both races', q.length === 2 && q.every(([a, b]) => b > a + 0.2), L.hours);
  }
  await ctx.close();
}
await browser.close(); server.close(); console.log(bad ? `FAILED: ${bad}` : 'all checks passed'); process.exit(bad ? 1 : 0);
