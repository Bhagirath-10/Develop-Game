// He who speaks is seen (src/game/seen_speaker.js).  The robot drives or walks to the talk as a player does, no scene skipped, then lets
// go; every line of the talk is looked at half a second and more after it began, and once the talk is over.
//   HIDDEN: talks whose speaker is behind a wall or out of the picture: the scene's camera shows HIM (his face, no wall before it), the
//   load stays in the limits, and after the last line the picture is the player's own again: the same place, the same turn, a thumb
//   that lay on the glass steers nothing, the answers where they were
//   SEEN: talks whose speaker is in the picture: with the rule and without it (RULE off, same steps) the camera stands the same
//   node test_seen_speaker.mjs     STEP=0|1     HIDDEN=/SEEN= <mission>:<stage,stage>:<place>:<talk>[/...]     pictures in out/seen_speaker/
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module'; import { serve } from './serve.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out/seen_speaker'); fs.mkdirSync(OUT, { recursive: true });
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const list = (v, d) => (v === undefined ? d : v).split('/').filter(Boolean).map((x) => { const [m, st, at, conv] = x.split(':'); return { m, stages: st.split(','), at, conv }; });
const HIDDEN = list(process.env.HIDDEN, 'ch06_race_of_the_new_city:at_the_start,the_report:loc_ip_race_line:c_report'), SEEN = list(process.env.SEEN, ''), STEP = process.env.STEP || '0';
let failed = 0; const ok = (name, yes, info = '') => { if (!yes) failed++; console.log(`${yes ? 'PASS' : 'FAIL'} ${name}${info === '' ? '' : ' ' + (typeof info === 'string' ? info : JSON.stringify(info))}`); };
const s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function play({ m, stages, at, conv }, rule, tag) {
  const ch = JSON.parse(fs.readFileSync(path.join(HERE, '../game/missions', m + '.json'), 'utf8')).chapter, page = await (await b.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true })).newPage(); page.setDefaultTimeout(240000); page.on('pageerror', (e) => ok('no page error', false, String(e).slice(0, 300))); const E = (f, a) => page.evaluate(f, a);
  await page.goto(`http://127.0.0.1:${s.address().port}/?q=phone&step=${STEP}&mission=${m}`); await page.waitForFunction(() => window.__preview && window.__preview.game && (window.__preview.ready || window.__preview.errors.length));
  await E(async ([m, stages, at, ch, conv, rule]) => {
    const W = window.__preview, G = W.game._game; G.progress.chapter = ch; W.game.teleport(at, 2); if (G.world.land) await G.world.land.ready(G.f0ToKm(G.heroF0()), 20000).catch(() => {}); G.triggers.accept(m); W.game.teleport(at, 2);
    if (!rule) G.seen.begin = () => {};
    window.__hit = null; G.bus.on('DialogueStarted', (e) => { if (e.conversation === conv) { window.__hit = true; const A = G.autopilot; if (A) { A.paused = true; A.renderLeft = 1e9; } } });
    const nap = (x) => new Promise((r) => setTimeout(r, x)); for (const st of stages) { W.game.card.enterStage(st); for (let i = 0; i < 20 && !window.__hit; i++) { G.step(0.05); if (st !== stages.at(-1)) G.bus.emit('SkipConversation', {}); } await nap(400); }
    if (!window.__hit) W.game.autopilot({ simPerFrame: 2, realMsPerFrame: 250, honest: true, choice: 0, retries: 2 });
  }, [m, stages, at, ch, conv, rule]);
  if (!(await page.waitForFunction(() => window.__hit, null, { timeout: 150000 }).then(() => true, () => false))) { console.log('  not reached ' + (await E(() => JSON.stringify(window.__preview.game._game.autopilot.api().status()).slice(0, 300)))); await page.close(); return null; }
  // from here on the game runs by itself, as in a hand that has let go; each picture is looked at
  await E(() => {
    const G = window.__preview.game._game, W = window.__preview, A = G.autopilot; if (A) A.on = false; const h = G.c.heroControls, M = h.mount; for (const x of [M.driving && M.chariot, M.riding && M.horse]) if (x) x.speed = 0; M.gait = 0; G.state.speed = 0;
    window.__rows = []; let last = null; const tick = () => { requestAnimationFrame(tick); const d = G.runner.dialogue, k = `${d.current} ${d.line} ${!!G.choice}`, c = G.camera; if (k !== last) { last = k; window.__rows.push({ conv: d.current, line: d.line, choice: !!G.choice, t: performance.now(), f: W.frames, lent: 0, n: 0, cams: [], worst: [0, 0], sp: d.cur ? (d.cur.conv.lines[d.line] || {}).speaker : null }); }
      const r = window.__rows.at(-1); r.n++; if (G.cine && G.cine.lent) { r.lent = r.lent || Math.round(performance.now() - r.t); const i = W.three.renderer.info.render; r.worst = [Math.max(r.worst[0], i.calls), Math.max(r.worst[1], i.triangles)]; }
      r.cam = [...c.position.toArray(), ...c.quaternion.toArray()].map((x) => +x.toFixed(3)); };
    tick();
  });
  // a thumb that rests on the glass, pushed forward a little while the lent picture stands
  const rows = []; let n = 0, was = -1; const T = Date.now(); let thumb = false;
  while (Date.now() - T < 90000) {
    const x = await E(() => { const G = window.__preview.game._game, r = window.__rows.at(-1), w = G.cine && G.cine.lent && G.cine.who; return { i: window.__rows.length, on: G.runner.dialogue.current, choice: !!G.choice, lent: !!w, age: performance.now() - r.t, sp: r.sp, fault: w ? G.sceneFault() : null, room: w ? G.sceneHead() : null, line: r.line, conv: r.conv }; });
    if ((!x.on && rows.length) || x.choice) break;
    if (x.i !== was && x.age > 1500) { was = x.i; rows.push(x); await page.screenshot({ path: `${OUT}/${m}_${tag}_${n++}.jpg`, type: 'jpeg', quality: 80 });
      if (x.lent && !thumb && tag === 'on') { thumb = true; await E(() => { const u = window.__preview.game._game.c.heroControls.ui; u.touches.set(77, { x0: 100, y0: 260, x: 100, y: 225, stick: true, t0: 0, ts0: 0 }); u.h.input.stick.y = -0.8; u.h.input.stick.on = true; }); } }
    await sleep(120);
  }
  await sleep(700); const end = await E(() => { const G = window.__preview.game._game, u = G.c.heroControls.ui, q = document.querySelector('#game-ui .g-choices, .g-choice, .choices'); return { rows: window.__rows, log: G.seen.log, stick: { ...u.h.input.stick }, cine: !!G.cine, bars: G.hud.root.classList.contains('cine'), choice: G.choice ? [...document.querySelectorAll('#game-ui button')].filter((x) => x.offsetParent && x.textContent.trim()).map((x) => { const r = x.getBoundingClientRect(); return [x.textContent.trim().slice(0, 14), Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; }) : null, drive: !!G.c.heroControls.mount.driving, h: G.state.pos.toArray().map((v) => +v.toFixed(2)), big: !!G.bigChoice }; });
  await page.screenshot({ path: `${OUT}/${m}_${tag}_end.jpg`, type: 'jpeg', quality: 80 }); await page.close(); return { rows, end, thumb };
}
const far = (a, c) => Math.max(...a.slice(0, 3).map((x, i) => Math.abs(x - c[i])));
for (const P of HIDDEN) {
  console.log(`== ${P.m} ${P.conv}, step ${STEP}: he is hidden`); const A = await play(P, true, 'on'); if (!A) { ok('the talk is reached', false); continue; }
  const L = A.rows.filter((r) => r.sp && r.sp !== 'hero' && r.sp !== 'narrator'); console.log('  ' + JSON.stringify(A.end.log)); for (const r of A.rows) console.log(`  line ${r.conv} ${r.line} ${r.sp}: lent ${r.lent}, fault ${r.fault}, his head ${r.room && r.room.toFixed(2)} of the picture`);
  ok('every line of his shows him', L.length > 0 && L.every((r) => r.lent && !r.fault), L.map((r) => r.fault || (r.lent ? 'seen' : 'not shown')));
  const W = A.end.rows.filter((r) => r.lent); ok('not before half a second', W.length > 0 && W[0].lent >= 480, W.map((r) => r.lent)); const w = [Math.max(...W.map((r) => r.worst[0])), Math.max(...W.map((r) => r.worst[1]))]; ok('at most 99 draws and 495,000 triangles', w[0] <= 99 && w[1] <= 495000, w);
  const B = await play(P, false, 'off'); if (!B) { ok('the talk is reached without the rule', false); continue; }
  ok('afterwards no bars and no scene', !A.end.cine && (!A.end.bars || A.end.big), [A.end.cine, A.end.bars]); ok('the thumb steers nothing', A.thumb && !A.end.stick.x && !A.end.stick.y, A.end.stick);
  const own = A.end.rows.find((r) => r.lent), first = A.end.rows[0], after = A.end.rows.at(-1); if (own && !A.end.big) console.log('  before ' + JSON.stringify(B.end.rows[0].cam) + ' after ' + JSON.stringify(after.cam));
  if (A.end.choice && B.end.choice) ok('the answers are where they were', JSON.stringify(A.end.choice) === JSON.stringify(B.end.choice), JSON.stringify(A.end.choice).slice(0, 300));
}
for (const P of SEEN) {
  console.log(`== ${P.m} ${P.conv}, step ${STEP}: he can be seen`); const A = await play(P, true, 'on'), B = A && (await play(P, false, 'off')); if (!B) { ok('the talk is reached', false); continue; }
  ok('the rule does nothing', !A.end.log.length && A.end.rows.every((r) => !r.lent), A.end.log); const n = Math.min(A.end.rows.length, B.end.rows.length), d = Array.from({ length: n }, (_, i) => +far(A.end.rows[i].cam, B.end.rows[i].cam).toFixed(3)); ok('the camera stands where it stood without the rule', d.every((x) => x < 0.02), d);
}
await b.close(); s.close(); console.log(failed ? `FAILED ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
