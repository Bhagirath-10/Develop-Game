// He who speaks is seen (src/game/seen_speaker.js).  The robot drives to the talk as a player does, no scene skipped, then lets go;
// every line of the talk and of what is said to the answer is looked at, and the picture after the last one.
//   HIDDEN: talks with "show_speaker", whose speaker stands behind a wall or among carts: the scene's camera shows HIM (his face, nothing
//   before it) from half a second on, the load stays in the limits, and for the answers and after the last line the picture is the
//   player's own again: the same place, the same turn; a thumb that lay on the glass steers nothing; the answers where they were
//   PLAIN: talks without the field: not one line of it runs
//   node test_seen_speaker.mjs     STEP=0|1     HIDDEN= PLAIN= <mission>:<stage,stage>:<place>:<talk>[/...] or none     pictures in out/seen_speaker/
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module'; import { serve } from './serve.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out/seen_speaker'); fs.mkdirSync(OUT, { recursive: true });
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const TALKS = { ch06: 'ch06_race_of_the_new_city:at_the_start,the_report:loc_ip_race_line:c_report', ch02: 'ch02_sons_of_the_reins:intro,harness,practice_lap,ashu:loc_arena_road:c_after_race', ch04: 'ch04_purochanas_mule_car:hire,load,drive,the_site,home:loc_lac_house_yard:c_vasanti',
  ashu: 'side_w_old_charioteer:meet,harness,to_line,race:loc_arena_road_start:c_ashu' };
const list = (v, d) => (v || d).split('/').filter((x) => x && x !== 'none').map((x) => { const [m, st, at, conv] = (TALKS[x] || x).split(':'); return { m, stages: st.split(','), at, conv }; });
const HIDDEN = list(process.env.HIDDEN, 'ch06/ch02/ch04'), PLAIN = list(process.env.PLAIN, 'ashu'), STEP = process.env.STEP || '0';
let failed = 0; const ok = (name, yes, info = '') => { if (!yes) failed++; console.log(`${yes ? 'PASS' : 'FAIL'} ${name}${info === '' ? '' : ' ' + (typeof info === 'string' ? info : JSON.stringify(info))}`); };
const s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// rule false: as it was before (the talk's word for it is not heard)
async function play({ m, stages, at, conv }, rule, spot = null) {
  const tag = rule ? 'after' : 'before', ch = JSON.parse(fs.readFileSync(path.join(HERE, '../game/missions', m + '.json'), 'utf8')).chapter, page = await (await b.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true })).newPage(); page.setDefaultTimeout(240000); page.on('pageerror', (e) => ok('no page error', false, String(e).slice(0, 300))); const E = (f, a) => page.evaluate(f, a);
  await page.goto(`http://127.0.0.1:${s.address().port}/?q=phone&step=${STEP}&mission=${m}`); await page.waitForFunction(() => window.__preview && window.__preview.game && (window.__preview.ready || window.__preview.errors.length));
  await E(async ([m, stages, at, ch, conv, rule]) => {
    const W = window.__preview, G = W.game._game; G.progress.chapter = ch; W.game.teleport(at, 2); if (G.world.land) await G.world.land.ready(G.f0ToKm(G.heroF0()), 20000).catch(() => {}); G.triggers.accept(m); W.game.teleport(at, 2);
    if (!rule) G.speakerSeen = () => {};
    window.__hit = null; G.bus.on('DialogueLine', () => { window.__said = performance.now(); }); G.bus.on('DialogueStarted', (e) => { if (e.conversation === conv && !window.__hit) { window.__hit = true; const A = G.autopilot; if (A) { A.paused = true; A.renderLeft = 1e9; } } });
    const nap = (x) => new Promise((r) => setTimeout(r, x)); for (const st of stages) { W.game.card.enterStage(st); for (let i = 0; i < 20 && !window.__hit; i++) { G.step(0.05); if (st !== stages.at(-1)) G.bus.emit('SkipConversation', {}); } await nap(400); }
    if (!window.__hit) W.game.autopilot({ simPerFrame: 2, realMsPerFrame: 250, honest: true, choice: 0, retries: 2 });
  }, [m, stages, at, ch, conv, rule]);
  if (!(await page.waitForFunction(() => window.__hit, null, { timeout: 240000 }).then(() => true, () => false))) { console.log('  not reached ' + (await E(() => JSON.stringify(window.__preview.game._game.autopilot.api().status()).slice(0, 300)))); await page.close(); return null; }
  // from here on the game runs by itself, as in a hand that has let go of the reins; each picture is noted
  // (the way to the talk is driven by the test's own player, and he arrives a step or fifty metres apart from one time to the next: the second play
  // goes on from the very spot and heading of the first.  apart: how far off he had come, in metres)
  const stood = await E((to) => {
    const G = window.__preview.game._game, W = window.__preview, A = G.autopilot; if (A) A.on = false; const M = G.c.heroControls.mount, V = G.state.pos.constructor; for (const x of [M.driving && M.chariot, M.riding && M.horse]) if (x) x.speed = 0; M.gait = 0; G.state.speed = 0;
    const me = G.heroF0(), stood = { at: me.toArray(), yaw: G.state.yaw, cam: G.state.camYaw, apart: to ? +Math.hypot(me.x - to.at[0], me.z - to.at[2]).toFixed(2) : 0 };
    if (to) { const p = G.sceneOf(new V(...to.at)), x = M.driving ? M.chariot : M.riding ? M.horse : null; G.state.pos.copy(p); G.state.yaw = to.yaw; G.state.camYaw = to.cam; if (x) { x.pos.copy(p); x.yaw = to.yaw; } }
    window.__rows = []; let last = null; const cam = () => [...G.camera.position.toArray(), ...G.camera.quaternion.toArray()].map((x) => +x.toFixed(4)), about = () => { const p = G.camera.position, h = G.state.pos, y = G.state.yaw, c = Math.cos(y), n = Math.sin(y), t = (x, z) => [x * c - z * n, x * n + z * c], e = G.camera.matrixWorld.elements, a = t(p.x - h.x, p.z - h.z), b = t(-e[8], -e[10]); return [a[0], p.y - h.y, a[1], b[0], -e[9], b[1]].map((x) => +x.toFixed(4)); }, lent = () => !!(G.cine && G.cine.lent);
    const tick = () => { requestAnimationFrame(tick); const d = G.runner.dialogue, k = `${d.current} ${d.line} ${!!G.choice}`; if (k !== last) { last = k; if (G.choice) window.__pre = window.__own; window.__rows.push({ at: [G.heroF0().x, G.heroF0().z], conv: d.current, line: d.line, choice: !!G.choice, t: performance.now(), sim: G.simT, secs: d.cur ? +d.lineLeft.toFixed(1) : 0, lent: 0, n: 0, start: [0, 0], worst: [0, 0], k: 0, own: [0, 0], sp: d.cur && !G.choice ? (d.cur.conv.lines[d.line] || {}).speaker : null }); }
      const r = window.__rows.at(-1); if (lent()) { r.lent = r.lent || Math.max(1, Math.round(performance.now() - (window.__said || r.t))); const i = W.three.renderer.info.render, w = ++r.n > 12 ? r.worst : r.start; w[0] = Math.max(w[0], i.calls); w[1] = Math.max(w[1], i.triangles); } else if (!G.cine && !G.bigChoice) { if (++r.k > 12) { const i = W.three.renderer.info.render; r.own[0] = Math.max(r.own[0], i.calls); r.own[1] = Math.max(r.own[1], i.triangles); } window.__own = cam(); window.__about = about(); if (window.__was) window.__first = window.__own; } window.__was = lent(); if (lent()) window.__kept = window.__own; };
    tick(); return stood;
  }, spot);
  const rows = [], pic = async (n) => page.screenshot({ path: `${OUT}/${m}_step${STEP}_${n}_${tag}.jpg`, type: 'jpeg', quality: 80 }); let was = -1, thumb = false, answers = null, tap = null, quiet = 0; const T = Date.now();
  while (Date.now() - T < 1500000 && quiet < 8) {
    const x = await E(() => { const G = window.__preview.game._game, r = window.__rows.at(-1), w = G.cine && G.cine.lent && G.cine.who; return { i: window.__rows.length, on: G.runner.dialogue.current, choice: !!G.choice, lent: !!w, age: performance.now() - r.t, play: G.simT - r.sim, sp: r.sp, fault: w ? G.sceneFault() : null, room: w ? G.sceneHead() : null, line: r.line, conv: r.conv, own: window.__own, about: window.__about, pre: window.__pre, big: !!G.bigChoice, cine: !!G.cine, calm: G.seen ? G.seen.calm() : null, note: note(r.sp) };
      function note(sp) { const n = sp && sp.startsWith('npc_') && G.npcByMission(sp), Q = G.seen; if (!n || !Q) return ''; const f = G.face(n), p = f.clone().project(G.camera), M = G.c.heroControls.mount, T = G.runner.tracker; return `${n.loaded ? '' : 'NO BODY '}${n.obj.visible ? '' : 'UNSEEN '}at ${Math.round((p.x + 1) * 400)},${Math.round((1 - p.y) * 180)}, ${f.distanceTo(G.camera.position).toFixed(1)} m; looked for ${Q.line ? ((performance.now() - Q.line.at) / 1000).toFixed(1) + ' s' : 'no more'}, in sight ${Q.sees(n, G.camera)}, calm ${Q.calm()} (speed ${(G.state.speed || 0).toFixed(2)}, car ${M.chariot ? (M.chariot.speed || 0).toFixed(2) : '-'}, gait ${M.gait}, foes ${G.c.heroControls.melee.foes().length}, clock ${T.active.filter((o) => o.durationS > 0).map((o) => o.def.id)}, pass ${!!G.passShown})`; } });
    quiet = !x.on && !x.choice ? quiet + 1 : 0;
    // (at two seconds a picture he is shown three seconds after the line began, two pictures and half a second: looked at when he is shown, or after 5 s)
    if (x.i !== was && x.age > (rule && !x.lent && x.sp && x.sp.startsWith('npc_') && x.calm ? 5000 : 1400) && !x.choice && x.on) { was = x.i; rows.push(x); await pic(`${x.conv}_${x.line}`);
      if (x.lent && !thumb) { thumb = true; await E(() => { const u = window.__preview.game._game.c.heroControls.ui; u.touches.set(77, { x0: 100, y0: 260, x: 100, y: 225, stick: true, t0: 0, ts0: 0 }); u.h.input.stick.y = -0.8; u.h.input.stick.on = true; }); } }
    // a tap on the words goes on to the next ones, as in any talk
    if (x.lent && x.conv !== conv && x.age > 1400 && !tap) {
      const key = () => E(() => { const d = window.__preview.game._game.runner.dialogue; return { k: `${d.current} ${d.line} ${d.page}`, left: +d.lineLeft.toFixed(2), f: window.__preview.frames }; }), box = await E(() => { const r = window.__preview.game._game.hud.subBox.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }), q = await key();
      if (q.left > 0.8) { await page.touchscreen.tap(...box); await page.waitForFunction((f) => window.__preview.frames >= f, q.f + 2); const z = await key(); tap = { left: q.left, from: q.k, to: z.k, ok: z.k !== q.k }; } }
    if (x.choice && x.play > 4 && !answers) {          // (four seconds of the game: at two seconds a picture the camera was still on its way after three of the clock)
      const q = await E(() => { const G = window.__preview.game._game, u = G.c.heroControls.ui; return { stick: { ...u.h.input.stick }, bars: G.hud.root.classList.contains('cine'), list: [...document.querySelectorAll('#game-ui *')].filter((x) => x.onclick || x.tagName === 'BUTTON' || /choice/.test(x.className)).filter((x) => x.offsetParent && x.textContent.trim() && !/^\W*\d/.test(x.textContent)).map((x) => { const r = x.getBoundingClientRect(); return [x.textContent.trim().slice(0, 14), Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; }) }; });
      answers = { ...q, own: x.own, about: x.about, pre: x.pre, big: x.big, cine: x.cine }; await pic('answers'); await E(() => { const G = window.__preview.game._game, c = G.choice; G.bus.emit('PlayerChoseOption', { conversation: c.conversation, choiceId: c.choiceIds[0] }); }); }
    await sleep(120);
  }
  await pic('end'); const end = await E(() => { const G = window.__preview.game._game, u = G.c.heroControls.ui; return { rows: window.__rows, log: G.seen ? G.seen.log : null, stick: { ...u.h.input.stick }, cine: !!G.cine, bars: G.hud.root.classList.contains('cine'), first: window.__first, kept: window.__kept, big: !!G.bigChoice }; });
  await page.close(); return { rows, end, thumb, answers, tap, stood };
}
// [metres, turn] between two cameras
const off = (a, c) => (a && c ? [+Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]).toFixed(2), +Math.max(...a.slice(3).map((x, i) => Math.abs(x - c[3 + i]))).toFixed(3)] : [99, 99]), near = (a, c) => Math.abs(a[0] - c[0]) < 0.25 && Math.abs(a[1] - c[1]) < 0.03;
for (const P of HIDDEN) {
  console.log(`== ${P.m} ${P.conv}, step ${STEP}: he is hidden`); const A = await play(P, true); if (!A) { ok('the talk is reached', false); continue; }
  const L = A.rows.filter((r) => r.sp && r.sp !== 'narrator'), mine = [P.conv, ...((JSON.parse(fs.readFileSync(path.join(HERE, '../game/missions', P.m + '.json'), 'utf8')).dialogue.find((c) => c.id === P.conv) || {}).choices || []).map((c) => c.then)], own = L.filter((r) => r.sp.startsWith('npc_') && mine.includes(r.conv)), shown = (r) => { const q = A.end.rows.find((x) => x.conv === r.conv && x.line === r.line && !x.choice); return !!q && q.lent > 0; }, his = own.filter((r) => r.lent || r.calm); console.log('  ' + JSON.stringify(A.end.log)); for (const r of A.rows) console.log(`  line ${r.conv} ${r.line} ${r.sp}: ${r.lent ? 'the scene\'s camera' : 'the player\'s camera'}, fault ${r.fault}, the head ${r.room ? r.room.toFixed(2) : '-'} of the picture ${r.note}`);
  ok('every line of his shows his face, nothing before it', his.length > 0 && his.every((r) => (r.lent || shown(r)) && !r.fault), his.map((r) => r.fault || (r.lent ? 'seen' : shown(r) ? 'shown later' : 'not shown'))); for (const r of own) if (!his.includes(r)) console.log(`  (${r.conv} ${r.line}: a chase or a fight has begun, the picture stays the player's)`); ok('the talk and what is said to the answer are heard', new Set(own.map((r) => r.conv)).size > 1, [...new Set(own.map((r) => r.conv))]);
  // (the half second is the first line's: while he is shown, his next line of the same talk goes on in the scene's picture at once)
  const W = A.end.rows.filter((r) => r.lent), w = [Math.max(...W.map((r) => r.worst[0])), Math.max(...W.map((r) => r.worst[1]))]; ok('not before half a second', W.length > 0 && A.end.rows.every((r, i, R) => !r.lent || r.lent >= 450 || (i > 0 && R[i - 1].lent && R[i - 1].conv === r.conv)), W.map((r) => r.lent)); console.log('  the first 12 pictures of a line: ' + JSON.stringify(W.map((r) => r.start)));
  const said = W.some((r) => r.conv !== P.conv); if (said) ok('after the last line the picture is the player\'s, as he left it', !A.end.cine && near(off(A.end.first, A.end.kept), [0, 0]), [A.end.cine, off(A.end.first, A.end.kept)]);
  ok('the thumb on the glass steers nothing', A.thumb && !!A.answers && !A.answers.stick.x && !A.answers.stick.y && !A.end.stick.x && !A.end.stick.y, [A.answers && A.answers.stick, A.end.stick]);
  const B = await play(P, false, A.stood); if (!B) { ok('the talk is reached as it was before', false); continue; }
  // (or no more than the player's own camera draws in the same talk without the rule)
  const o = B.end.rows.filter((r) => r.own[0] && mine.includes(r.conv) && !r.choice).map((r) => r.own), O = [Math.max(0, ...o.map((x) => x[0])), Math.max(0, ...o.map((x) => x[1]))]; ok('at most 99 draws and 495,000 triangles once the look behind the walls has answered, or not more than without the rule', w[0] > 0 && ((w[0] <= 99 && w[1] <= 495000) || (w[0] <= O[0] && w[1] <= O[1])), { with_it: w, without: O });
  console.log(`  the second play had come ${B.stood.apart} m beside the first, and goes on from its spot`);
  // (the talk goes on under the lent camera as fast as without it: the game's own seconds from its first word to the answers)
  const upTo = (r) => { const k = r.end.rows.findIndex((q) => q.choice); return k < 0 ? null : +(r.end.rows[k].sim - r.end.rows[0].sim).toFixed(1); }, each = (r) => r.end.rows.map((q, i, a) => `${q.choice ? 'answers' : `${q.conv} ${q.line}`} ${i + 1 < a.length ? (a[i + 1].sim - q.sim).toFixed(1) : '-'} s (planned ${q.secs})`).join(', ');
  console.log('  game time with it: ' + each(A)); console.log('  and without it:    ' + each(B)); ok('the talk is at most a second longer', upTo(A) !== null && upTo(B) !== null && upTo(A) - upTo(B) < 1, [upTo(A), upTo(B)]); if (said) ok('a tap on the words goes on to the next ones', !!A.tap && A.tap.ok, A.tap);
  // (over the answers the player's camera leans a little to him, feel.js: it stands where it stood over them before; from where he left it it goes on settling, as it would have during the line)
  const now = off(A.answers && A.answers.own, B.answers && B.answers.own), m = [A, B].map((r) => off(r.answers && r.answers.own, r.answers && r.answers.pre));
  // (and as it stands to him: where the camera is and looks, seen from his place and his heading; the origin of the world moves by whole kilometres)
  const him = off(A.answers && A.answers.about, B.answers && B.answers.about);
  // (and he himself: as far apart over the answers as at the first word of the talk, so the rule has not moved him)
  const he = (r, c) => { const x = r.end.rows.find(c); return x && x.at; }, apart = (c) => { const a = he(A, c), b = he(B, c); return a && b ? [a[0] - b[0], a[1] - b[1]] : null; }, d0 = apart((x) => x.conv === P.conv), d1 = apart((x) => x.choice), len = (v) => +Math.hypot(...v).toFixed(2);
  ok('he stands where he stood at the first word', !!d0 && !!d1 && len([d1[0] - d0[0], d1[1] - d0[1]]) < 0.1, { apart_at_the_first_word: d0 && len(d0), over_the_answers: d1 && len(d1) });
  ok('for the answers the picture is the player\'s, the same as before', !!A.answers && !A.answers.cine && (A.answers.big || (!A.answers.bars && (near(now, [0, 0]) || near(him, [0, 0])))), [A.answers && A.answers.cine, A.answers && A.answers.big, now, ...m, { seen_from_him: him }]);
  ok('the answers are where they were', !!A.answers && !!B.answers && A.answers.list.length > 1 && JSON.stringify(A.answers.list) === JSON.stringify(B.answers.list), JSON.stringify(A.answers && A.answers.list).slice(0, 400) + ' before ' + JSON.stringify(B.answers && B.answers.list).slice(0, 400));
}
for (const P of PLAIN) {
  console.log(`== ${P.m} ${P.conv}, step ${STEP}: a talk without the field`); const A = await play(P, true); if (!A) { ok('the talk is reached', false); continue; }
  ok('nothing of the rule runs', A.end.log === null && A.rows.length > 0 && A.end.rows.every((r) => !r.lent), [A.end.log, A.rows.length]);
}
await b.close(); s.close(); console.log(failed ? `FAILED ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
