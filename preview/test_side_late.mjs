// Plays side missions with the test autopilot and takes a picture in every stage, so a person can look at each scene
// (test_all_missions.mjs takes only the start, the middle and the end).
// (between plays: ; or / ; the test machines of GitHub take only letters, digits and . , : = * / -)
//   PLAYS="side_a;side_b:1;side_c:0:job.water.turn=voice,dharma.side=pandava" node test_side_late.mjs
// Each play: the mission, the answer the robot picks (default 0), flags set before it starts (a repeatable job shows
// another evening); chapter=16 sets the chapter (a story mission has its own); approach=down_river takes that way of a deed; nishka=5 puts money in his purse, plan=c_ashu.pay gives that answer to that talk.  seen=ch06.seen_in_stable: this flag is true in every stage (the robot is never seen, so it never came to the stage in which who was seen runs for it).  Env: PICS=0 (no pictures), LINES=c_a,c_b (every line of these scenes), BACK=goal_a,goal_b (on the way to these goals the picture looks behind him: who follows), TRACE=1 (where he is at every look), LANG2=hi (Hindi words), SIZE=800x360, PLAY_TIME_S (default 240, on GitHub's slower machines 420), SLOWCLEAR=s (the houses on a story place's ground go that much later), SLOW=ms (every body comes that much later, as on a slow phone), HONEST=1 (the slow honest player: walks every metre, watches every scene to its end, reads every answer), LOSE=play_dice (the small games he loses), OPTIONAL=1 (he also fetches what is only offered: "Optional: fetch the harness"), AT=9.2401,9.2491 and AT_YAW=2.7 (a team is put there), STICK=1 (and can a player drive it out), WHO=1 (who stands where, in every stage), TAP=archer,ask (at these talk goals the robot stands still and a real finger presses the Talk button on the screen).
// Pictures: out/side_late/<mission>_<n>_<stage>.jpg, and ..._scene-<conversation>.jpg as each scene with its own camera begins; ..._mid-<goal>.jpg in the middle of a goal that lasts longer than about 40 s, as the player sees it.  Exit code 1 when a play does not end in MISSION PASSED.
import { watchFaces, drawnFault } from './face_check.mjs';
import { cityOn, townNow } from './town_people.mjs';          // (CITY=1: with the town's own people)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out/side_late');
fs.mkdirSync(OUT, { recursive: true });
const [VW, VH] = (process.env.SIZE || '800x360').split('x').map(Number), LIMIT = Number(process.env.PLAY_TIME_S || (process.env.CI ? 420 : 240)) * 1000, PICS = process.env.PICS !== '0';
const BACK = (process.env.BACK || '').split(',').filter(Boolean);
const EMPTY_S = 20, HOLDS_KNOWN = {};          // "<mission>/<stage>/<goal>": why he may stand there longer with nobody left to fight
const plays = (process.env.PLAYS || '').split(/[;/]/).map((s) => s.trim()).filter(Boolean).map((s) => { const [id, choice, flags] = s.split(':'); return { id, choice: Number(choice || 0), flags: (flags || '').split(',').filter(Boolean).map((f) => f.split('=')) }; });
if (!plays.length) { console.log('FAILED: no PLAYS given, nothing was played (PLAYS=<mission>:<answer>[:flag=value,..]/<mission>:0)'); process.exit(1); }
const unknown = plays.filter((p) => !fs.existsSync(path.join(HERE, '../game/missions', p.id + '.json'))).map((p) => p.id); if (unknown.length) { console.log(`FAILED: no such mission: ${unknown.join(', ')}`); process.exit(1); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = await serve(0), port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const [n, p] of plays.entries()) {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, hasTouch: true }), page = await ctx.newPage(), errors = [], t0 = Date.now();
  page.setDefaultTimeout(120000);
  if (process.env.SLOW) await page.route(/\/chars\/[^?]*\.glb/, async (x) => { await sleep(Number(process.env.SLOW)); await x.continue(); });
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  const status = () => page.evaluate(() => window.__preview.game.autopilot().status());
  let st = {}, k = 0, face = { lines: 0, bad: [] }; const seen = [];
  const shot = async (tag) => {
    if (!PICS) return;
    // (the robot runs faster than a slow machine lays out a town: he stood on bare ground before the royal stables)
    await page.waitForFunction(() => { const G = window.__preview.game._game, k = G.f0ToKm(G.heroF0()); return !G.sys.builtTile(k) || G.world.tileAt(k.x, k.y); }, null, { timeout: 60000 }).catch(() => {});
    // (and put on it: with the robot stopped he stood a metre under the ground that had just come, the camera with him)
    await page.evaluate(() => window.__preview.game.autopilot().peek((g) => { if (g.cine) return; const m = g.c.heroControls.mount, x = m.driving ? m.chariot : m.riding ? m.horse : null, p = x ? x.pos : g.state.pos, y = g.c.floorAt ? g.c.floorAt(p, p.y + 0.8) : null; if (y !== null && y - p.y > 0.3) { console.log('put on the ground that came later', (y - p.y).toFixed(1)); p.y = y; g.state.pos.y = y; } })).catch(() => {});
    try {
      // (a road is cut or he is set down as the stage begins: the picture is dark for that moment, and with the robot stopped the game's
      // clock stands, so it stayed black.  The clock goes on till it is light, 6 s at the most: then something forgot to lift it)
      // (a scene as well: its first line is there before the light, its time stands still so long, mission.js; four scenes were only black pictures)
      { let dark = 0; while (dark < 6 && await page.evaluate(() => { const g = window.__preview.game._game; if (!(g.fadeEl && g.fadeEl.classList.contains('on'))) return false; g.step(0.1); return true; })) { dark += 0.1; await sleep(100); } if (dark >= 6) errors.push(`dark for 6 s at ${tag}`); else if (dark) console.log(`      picture ${tag}: dark for ${dark.toFixed(1)} s first`); }
      // SWEEP=1: the camera's way down onto the hero as the mission begins, in four pictures (feel.js), as it would be from where he stands
      if (process.env.SWEEP && k === 0) for (const at of [0, 0.3, 0.6, 0.85]) {
        const side = await page.evaluate((at) => window.__preview.game.autopilot().peek((g, ap) => { ap.paused = true; ap.renderLeft = 6; if (g.cine) return 'a scene'; const f = g.feel; if (!at) window.__side = f.sweepWay(); f.sweep = window.__side ? { get t() { return at * 2.4; }, set t(v) {}, side: window.__side } : null; return window.__side; }), at);
        const f1 = await page.evaluate(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f1 + 4, { timeout: 60000 }); const left = await page.evaluate(() => window.__preview.game.autopilot().peek((g) => !!g.feel.sweep));
        console.log(`      sweep ${at}: side ${side}${side && side !== 'a scene' && !left ? ', broken off (something stands in the way)' : ''}`); if (side === 'a scene') break;
        await page.screenshot({ path: path.join(OUT, `${p.id}_${n}_sweep_${at}.jpg`), type: 'jpeg', quality: 70 });
      }
      if (process.env.SWEEP && k === 0) await page.evaluate(() => window.__preview.game.autopilot().peek((g) => { g.feel.sweep = null; }));
      // (in a scene nobody is turned: its people and its camera stay as the player sees them)
      // a wide look at the people of the scene, without the title card over them; a moment for bodies still loading
      // (a "mid-" picture is what the player sees: nobody turns the camera, it stands behind him as always)
      await page.evaluate(([low, back]) => window.__preview.game.autopilot().peek((g, ap) => {
        if (low === 'own') { ap.paused = true; ap.renderLeft = 3; return; }          // (OWN=10: every 10 s of the play a picture through the player's own camera, as it stands)
        if (low === 'mid') { const s = g.state; ap.paused = true; s.camYaw = s.yaw + (back ? Math.PI : 0); s.camDist = 4.2; s.camPitch = -0.28; ap.renderLeft = 3; return; }
        ap.paused = true; const s = g.state, near = [...g.npcs.values()].filter((n) => n.pos && !n.gone && Math.hypot(n.pos.x - s.pos.x, n.pos.z - s.pos.z) < 25);
        const far = near.filter((n) => Math.hypot(n.pos.x - s.pos.x, n.pos.z - s.pos.z) > 0.7), m = far.length ? far : near;
        if (m.length && !g.cine) { const x = m.reduce((a, n) => a + n.pos.x, 0) / m.length - s.pos.x, z = m.reduce((a, n) => a + n.pos.z, 0) / m.length - s.pos.z; const M = g.c.heroControls && g.c.heroControls.mount, seat = M && (M.driving || M.riding); if (Math.hypot(x, z) > 0.3) { s.camYaw = Math.atan2(x, z) + 0.35; if (!seat) s.yaw = s.camYaw; } }          // (on his chariot only the camera turns: the robot's car goes where he looks, and it stood with its nose in the stables)
        s.camDist = 7; s.camPitch = low ? -0.6 : -0.3; ap.renderLeft = 3;
        if (!document.getElementById('late-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'late-css', textContent: '.mc{display:none!important}' }));
      }), [tag.startsWith('own-') ? 'own' : tag.startsWith('mid-') ? 'mid' : tag.startsWith('at-'), BACK.includes(tag.slice(4))]);
      if (!process.env.SLOW) await page.waitForFunction(() => window.__preview.game.autopilot().peek((g) => [...g.npcs.values()].every((n) => n.gone || n.loaded || Math.hypot(n.pos.x - g.heroF0().x, n.pos.z - g.heroF0().z) > 30)), null, { timeout: 30000 }).catch(() => {});
      // (a scene behind a stage's black picture: the robot stands still at its first line, so the light would never come)
      await page.evaluate(() => window.__preview.game.autopilot().peek((g) => { for (let i = 0; i < 40 && g.stageFade && g.stageFade.on; i++) g.stageFade.tick(0.1); }));
      await sleep(1200); await page.evaluate(() => window.__preview.game.autopilot().render(4));
      const f0 = await page.evaluate(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + 3, { timeout: 60000 });
      if (tag.startsWith('scene-')) { const x = await drawnFault(page); if (x === 'ended by a fail') console.log(`      scene ${tag.slice(6)}: ended by a fail (the player tries again), its picture is not judged`); else if (x) errors.push(`scene ${tag.slice(6)}, as drawn: ${x}`); }
      if (/shake|on_cart/.test(tag)) console.log(`      thief ${tag}: ${JSON.stringify(await page.evaluate(() => { const T = window.__preview.game._game.sys.cartThief; return T && { ...T.facts, log: T.log }; }))}`);
      const here = await page.evaluate(() => { const G = window.__preview.game._game, n = (G.carNotes || []).splice(0); return G.whereNow ? { ...G.whereNow(), cars: n.length ? n : undefined } : null; }).catch(() => null); if (here && !tag.startsWith('scene-') && (here.seat !== 'foot' || here.cars || here.roof_over_him_m !== null)) console.log(`      picture ${tag}: ${JSON.stringify(here)}`);
      if (cityOn) console.log(`      town, ${tag}: ${JSON.stringify(await townNow(page))}`);
      await page.screenshot({ path: path.join(OUT, `${p.id}_${n}_${String(k++).padStart(2, '0')}_${tag}.jpg`), type: 'jpeg', quality: 70 });
      // LINES=c_a,c_b: of these scenes the picture of every later line too, with everybody where the play has brought them
      if (tag.startsWith('scene-') && (process.env.LINES || '').split(',').includes(tag.slice(6))) {
        const ask = (i) => page.evaluate(([c, i]) => window.__preview.game.autopilot().peek((g) => { const L = g.def.dialogue.find((d) => d.id === c).lines, l = L[i]; if (l && g.cine) g.onLine({ conversation: c, index: i, speaker: l.speaker, key: l.text && l.text.key }); return !!(l && g.cine); }), [tag.slice(6), i]);
        for (let i = 1; await ask(i); i++) { await sleep(400); await page.evaluate(() => window.__preview.game.autopilot().render(4)); const f1 = await page.evaluate(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f1 + 3, { timeout: 60000 }); await page.screenshot({ path: path.join(OUT, `${p.id}_${n}_${String(k - 1).padStart(2, '0')}_${tag}_line${i + 1}.jpg`), type: 'jpeg', quality: 70 }); }
        await ask(0);
      }
    } catch (e) { errors.push('picture: ' + String(e).slice(0, 160)); } finally { await page.evaluate(() => { if (!window.__faces.ready) window.__preview.game.autopilot().pause(false); }).catch(() => {}); }       // (a scene began meanwhile: the robot waits for its picture)
  };
  try {
    // the page starts without the robot: first the hour and the flags of this play, then the robot, which stops by itself
    // as every stage begins, for its picture
    await page.goto(`http://127.0.0.1:${port}/?q=${process.env.STEP ? `phone&step=${process.env.STEP}` : 'low'}&mission=${p.id}${process.env.LANG2 === 'hi' ? '&lang=hi' : ''}${process.env.SLOWCLEAR ? '&slowclear=' + process.env.SLOWCLEAR : ''}${cityOn}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__preview && window.__preview.game && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 240000 });
    // (the flags before he stands there: a job that starts with "go to the cart" chose its evening in the first second)
    await page.evaluate((fl) => { const g = window.__preview.game._game; for (const [f, v] of fl) if (f === 'passed') g.runner.log.markPassed(v, { test: true }); else if (f !== 'chapter' && f !== 'approach') g.flags.set(f, v === 'true' ? true : v === 'false' ? false : v); }, p.flags);
    // the land is that of the mission's own chapter before he comes there: the camps of the war have their tents from
    // chapter 13 on, and a camp once made without them stayed an empty field (the page itself starts in chapter 1)
    await page.evaluate((c) => { const g = window.__preview.game._game, n = c || (/^(story|prep|deed)$/.test(g.def.kind) ? g.def.chapter : 0); if (n) g.progress.chapter = Number(n); }, (p.flags.find(([f]) => f === 'chapter') || [])[1] || 0);
    // the honest player takes the mission where it is given (the page puts the hero into the school of Hastinapura, hours of road away): where its
    // Start button is, trigger.location before giver.location as in campaign.js.  From the giver's own place he ran 1613 m to the muster of the herds
    if (process.env.DIFF) await page.evaluate((d) => { document.body.dataset.difficulty = d; }, process.env.DIFF);          // (katha, yoddha, maharathi: how foes fight)
    if (process.env.HONEST === '1') { await page.evaluate(() => { const W = window.__preview; const d = W.game._game.def; W.game.teleport((d.trigger && d.trigger.location) || d.giver.location, 2); }); await sleep(3000);
      // (a finger on the screen: the page shows its touch buttons, and the robot looks before every talk whether its button is there)
      await page.touchscreen.tap(VW * 0.6, VH * 0.3); await page.waitForFunction(() => document.body.classList.contains('hero-touch'), null, { timeout: 20000 }).catch(() => console.log('      the page shows no touch buttons')); }
    // (the road of a deed goes in with the robot: set a moment later it had chosen the other one already, on a quick machine)
    const approach = (p.flags.find(([f]) => f === 'approach') || [])[1];
    await page.evaluate(({ choice, honest, lose, optional, approach, way }) => { window.__preview.game.autopilot(honest ? { simPerFrame: 2, realMsPerFrame: 250, honest: true, choice, lose, optional, approach, way } : { simPerFrame: 0.6, choice, lose, optional, approach, way }); }, { way: process.env.WAY || '', choice: p.choice, approach, optional: process.env.OPTIONAL === '1', honest: process.env.HONEST === '1', lose: (process.env.LOSE || '').split(',').filter(Boolean) });
    await page.evaluate(watchFaces, { nowait: !!process.env.NOWAIT });
    await page.evaluate(({ fl, choice, pics, spotKm, atYaw, trace, tap, own }) => {
      window.__preview.game.autopilot().peek((g, ap) => {
        for (const [f, v] of fl) if (f === 'chapter') g.progress.chapter = Number(v); else if (f === 'approach') ap.opts.approach = v; else if (f === 'nishka') g.bus.on('StageStarted', () => { const I = g.hub.inventory; if (I.nishka() < Number(v)) I.addNishka(Number(v) - I.nishka()); }); else if (f === 'passed') continue; else if (f === 'seen') g.bus.on('StageStarted', () => g.runner.ctx.setFlag(v, true)); else if (f === 'plan') { const [c, x] = v.split('.'); (ap.opts.plan = ap.opts.plan || {})[c] = x; } else g.flags.set(f, v === 'true' ? true : v === 'false' ? false : v);
        const h = g.def?.availability?.hours, at = g.hub.clock.hour; if (h && !(at >= h.from && at < h.to)) g.hub.clock.setHour(h.from + 0.25);
        window.__late = { want: null, ready: null, t: 0, seen: [] };
        g.bus.on('StageStarted', (e) => { window.__late.seen.push(e.stageId); window.__late.want = e.stageId; window.__late.t = ap.simT; });
        if (g.runner.ctx?.stageId) window.__late.want = g.runner.ctx.stageId;
        // who saw him, and from where: every 0.25 of a filling eye (m east/north of the arena-style plan: the guard, his post's look and his look now in degrees, the hero, on his feet or crouched)
        window.__late.eyes = []; const eyeAt = new Map(); g.bus.on('WatcherAlert', (e) => { const k = Math.floor(e.meter * 4), n = g.npcs.get(e.watcherEntityId); if (!n || k <= (eyeAt.get(n.id) || 0) || window.__late.eyes.length > 30) { if (n && k < (eyeAt.get(n.id) || 0)) eyeAt.set(n.id, k); return; } eyeAt.set(n.id, k); const km = (p) => { const q = g.f0ToKm(p); return `${(q.x * 1000).toFixed(1)}/${(q.y * 1000).toFixed(1)}`; }, deg = (a) => Math.round((((a * 180 / Math.PI) % 360) + 360) % 360);
          window.__late.eyes.push(`${ap.simT.toFixed(1)} s ${n.localId || n.id} at ${km(n.pos)} post ${n.scan ? deg(n.scan.base) : '-'} looks ${deg(n.yaw)}: ${(k / 4).toFixed(2)}, he at ${km(g.heroF0())}${g.c.heroControls.moves.crouch ? ' low' : ''}`); });
        // where a team has to stop: how much is free round the goal, to every side (m, 12 at most), and where he stood
        window.__late.rooms = []; const flat2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), room = (p) => { const D = p.clone(); let r = 12; for (let k = 0; k < 24; k++) { D.set(Math.sin(k * Math.PI / 12), 0, Math.cos(k * Math.PI / 12)); while (r > 0.5 && g.c.wallAhead(g.sceneOf(p), D, r)) r -= 0.5; } return r; };
        g.bus.on('ObjectiveEnded', (e) => { const o = g.def.stages.flatMap((s) => s.objectives || []).find((x) => x.id === e.objectiveId), km = o && ['drive_chariot', 'race'].includes(o.type) && o.location && g.runner.ctx.resolveLocation(o.location); if (km) { const p = g.onGround(g.kmToF0(km)); window.__late.rooms.push(`${o.id} at ${o.location}: ${room(p)} m free, he stopped ${flat2(p, g.heroF0()).toFixed(1)} m from it`); } });
        // (honest: a small game runs in real time, so the clock of the play does too while one is open; else its minutes are not a player's)
        if (ap.opts.honest) { const frame = ap.frame.bind(ap), fast = ap.opts.simPerFrame; ap.frame = (dt) => { ap.opts.simPerFrame = g.runner.clockHeld && g.runner.clockHeld() ? ap.opts.step : fast; frame(dt); }; }
        ap.opts.tap = tap; const watch = ap.watch.bind(ap);
        // TRACE=1: the first 20 s after he takes the reins, every half second (second, yaw, speed, what blocks him, what the robot does and wants)
        const tr = window.__trace = []; let since = null, last = 0, wasY = null; if (trace) { const step = g.step.bind(g); g.step = (dt) => { const m = g.c.heroControls.mount, y0 = m.driving && m.chariot ? m.chariot.yaw : null; step(dt); const y = m.driving && m.chariot ? m.chariot.yaw : null; if (y === null) { since = null; wasY = null; return; } if (since === null) { since = ap.simT; last = -1; } const jump = wasY !== null && Math.abs(Math.atan2(Math.sin(y - wasY), Math.cos(y - wasY))) > 0.15; wasY = y; if (ap.simT - since < 20 && (jump || ap.simT - last > 0.5) && tr.length < 200) { last = ap.simT; const k = g.f0ToKm(g.heroF0()), f = ap.feet, w = f && f.way; tr.push([ap.simT.toFixed(1), jump ? 'JUMP' : '', y.toFixed(2), g.state.yaw.toFixed(2), m.chariot.speed.toFixed(1), g.state.blocked || '-', (k.x * 1000).toFixed(1) + '/' + (k.y * 1000).toFixed(1), g.runner.dialogue.current || '', f && f.off ? 'off' : '', w && w.pts && w.pts[0] ? (() => { const q = g.f0ToKm(w.pts[0]); return 'to ' + (q.x * 1000).toFixed(0) + '/' + (q.y * 1000).toFixed(0) + (w.car ? ' car' : ''); })() : '', String(ap.why || '').slice(0, 40)].join(' ')); } }; }
        // and a picture as he comes to the place of a goal, on foot or in a boat: what stands there is to be seen; and one of him in the boat, with who sits in it, and where his road goes on after it was cut
        let ownT = 0; const come = new Set(), goalNear = () => { if (own && ap.simT - ownT >= own && !g.sys.dark && !g.cine) { ownT = ap.simT; return `own-${Math.round(ap.simT)}s`; } const B = g.sys.boat, on = B && B.on; if (on && on.aboard && on.t > 1.5 && !g.sys.dark && !come.has('boat-' + on.d.id)) { come.add('boat-' + on.d.id); return 'boat-' + on.d.id; } const cm = on && on.aboard && !g.sys.dark && on.d.params.cut_to_m, G = cm && B.goalAt(); if (G && !come.has('cut-' + on.d.id) && Math.hypot(G.x - g.heroF0().x, G.z - g.heroF0().z) < cm - 3) { come.add('cut-' + on.d.id); return 'cut-' + on.d.id; } for (const o of g.runner.tracker?.active || []) { const d = o.def, km = d.location && o.state === 'active' && g.runner.ctx.resolveLocation(d.location); if (!km || come.has(d.id)) continue; const q = g.kmToF0(km), h = g.heroF0(); if (Math.hypot(q.x - h.x, q.z - h.z) < 22) { come.add(d.id); return 'at-' + d.id; } } return null; };
        // and one in the middle of every goal that lasts (longer than about 40 s): half of its time held, or half of its road behind him
        const mids = new Map(), LASTS = /^(drive_chariot|race|follow|escort|defend|survive|go_to|reach_unseen|wait)$/; const goalMid = () => {
          const o = (g.runner.tracker?.active || []).find((x) => x.state === 'active' && !x.def.optional), d = o && o.def; if (d && d.params && d.params.on_cart) { const c = g.sys.cartThief, O = c && c.o, k = `mid-${d.id}-${O && O.felled}`; if (!O || O.phase !== 'on' || O.t < 0.5 || mids.has(k)) return null; mids.set(k, {}); return k; }          // (the thief stands on the cart)
          if (!d || !LASTS.test(d.type) || g.sys.dark) return null;
          const km = d.location && g.runner.ctx.resolveLocation(d.location), q = km && g.kmToF0(km), h = g.heroF0(), off = q ? Math.hypot(q.x - h.x, q.z - h.z) : 0; let m = mids.get(d.id); if (!m) mids.set(d.id, (m = { t: ap.simT, off })); if (m.done) return null;
          const t = ap.simT - m.t, held = d.time_limit_s ? 0 : o.durationS || 0; if (t < 20) return null;
          if (held >= 40 ? (o.held ?? o.elapsed) >= held / 2 : m.off > 120 && t < 90 ? off <= m.off / 2 : t >= 25) { m.done = true; return 'mid-' + d.id; } return null; };
        const spent = window.__late.spent = {};      // game seconds by what the robot did (its note without the numbers)
        // no beast of the streets vanishes before his eyes to make room for two who talk (talk_room.js): only far off, or as a scene begins
        // (before his eyes: in the picture, and not smaller than 3 of its 360 lines, src/render/beasts_drawn.js; a hen 54 m off is 2)
        const SMALL = { chicken: 50, dog: 75 }, inPicture = (a) => { const v = g.heroF0().set(a.x, a.y + 0.3, a.z).project(g.camera); return Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1; };
        let herd = new Map(); const vanished = window.__late.vanished = []; const beasts = () => { const A = g.world.animals, h = g.sceneOf(g.heroF0()); if (!A || !A.live) return; if (!g.cine) for (const [k, a] of herd) if (!A.live.has(k)) { const d = Math.hypot(a.x - h.x, a.z - h.z); if (d < 70 && g.places.talk.has(a.x, a.z)) (d < (SMALL[a.id] || 70) && inPicture(a) ? vanished : window.__late.gone || (window.__late.gone = [])).push(`${a.id} ${Math.round(d)} m from him`); } herd = new Map([...A.live].map(([k, a]) => [k, { id: a.id, x: a.o.position.x, y: a.o.position.y, z: a.o.position.z }])); };
        let held = spotKm && spotKm.split(',').map(Number);      // (AT: once he drives he is put there with his team, to look at one tight spot)
        ap.watch = () => { watch(); beasts(); if (held && ap.feet && ap.feet.seat && ap.simT > 45) { const q = g.onGround(g.kmToF0({ x: held[0], y: held[1] })); held = null; ap.feet.seat.yaw = atYaw; ap.feet.put(q); } if (ap.opts.honest && !ap.paused) { const w = `${g.runner.ctx?.stageId}: ${g.runner.dialogue.current ? 'scene ' + g.runner.dialogue.current : String(ap.why || '').replace(/[-\d.]+/g, '#').slice(0, 110)}`; spent[w] = (spent[w] || 0) + ap.opts.step; const T = window.__late.trail || (window.__late.trail = {}), L = T[w] || (T[w] = []), n = Math.floor(spent[w] / 10); if (L.length <= n && L.length < 40) { const k = g.f0ToKm(g.heroF0()), o = (g.runner.tracker?.active || []).find((x) => x.def.type === 'escort'), f = o && g.sys.entities(o.def.target)[0], j = f && g.f0ToKm(f.pos); L.push([Math.round(ap.simT), Math.round(k.x * 1000), Math.round(k.y * 1000), ...(j ? [Math.round(Math.hypot(j.x - k.x, j.y - k.y) * 1000)] : [])].join('/')); } } const l = window.__late; if (pics && !l.want && !l.ready && !ap.paused && !g.cine) { l.want = goalNear() || goalMid(); if (l.want) l.t = ap.simT; } if (pics && !ap.paused && !window.__faces.ready && !l.ready && l.want && ap.simT - l.t >= 0.05) { l.ready = l.want; l.want = null; ap.paused = true; ap.renderLeft = 3; } };
      });
    }, { fl: p.flags, choice: p.choice, pics: PICS, spotKm: process.env.AT || '', atYaw: Number(process.env.AT_YAW || 0), trace: process.env.TRACE === '1', own: Number(process.env.OWN || 0), tap: (process.env.TAP || '').split(',').filter(Boolean) });
    // the lowest prana of every stage, how often he fell in it, and which goals were met while he lay there (a win that is none)
    await page.evaluate(() => { const g = window.__preview.game._game, L = window.__late, P = L.prana = {}; let lay = false; const of = () => { const id = g.runner.ctx && g.runner.ctx.stageId; return id ? P[id] || (P[id] = { low: 100, fell: 0, met: [] }) : null; };
      const step = g.step.bind(g); g.step = (dt) => { step(dt); const q = of(), v = g.sys.heroHp; if (!q || !Number.isFinite(v)) return; q.low = Math.min(q.low, v); if (v <= 0 && !lay) q.fell++; lay = v <= 0; };
      g.bus.on('ObjectiveCompleted', (e) => { const q = of(); if (q && g.sys.heroHp <= 0) { q.low = 0; q.met.push(e.objectiveId); } }); });
    // SLOW=tray:60 (goal:seconds, with commas): he stands so long before that goal, as one who looks for it: does the stage wait for him?
    if (process.env.SLOW) await page.evaluate((L) => { const ap = window.__preview.game.autopilot(); ap.peek((g, a) => { const robot = a.decide.bind(a), since = {}; a.decide = (dt) => { const T = g.runner.tracker, o = T && T.active && T.active.find((x) => x.state === 'active' && !x.def.optional), s = o && L[o.def.id];
      if (s && !g.cine && !g.runner.dialogue.current) { since[o.def.id] = (since[o.def.id] || 0) + dt; if (since[o.def.id] < s) { g.state.speed = 0; a.why = `${o.def.id}: he looks for it`; return; } } robot(dt); }; }); }, Object.fromEntries(process.env.SLOW.split(',').map((x) => x.split(':')).map(([k, s]) => [k, Number(s)])));
    // a goal he has to hold (defend, survive): how long he stands there with nobody near who fights and nothing else to do, after foes were there
    // (ch03_march_of_the_levy: the scouts were beaten in seconds and the clock ran on for 143 s; test_waits.mjs saw only that the file has foes)
    await page.evaluate(() => { const g = window.__preview.game._game, S = g.sys, L = window.__late, H = L.holds = {}, own = { stage: null, t: 0, met: false }; let run = 0, hp = 100;
      const step = g.step.bind(g); g.step = (dt) => { step(dt); const c = g.runner.ctx, A = (g.runner.tracker && g.runner.tracker.active || []).filter((o) => o.state === 'active'), hurt = S.heroHp < hp - 0.01; hp = S.heroHp; if (!c || !c.stageId) return;
        if (own.stage !== c.stageId) { own.stage = c.stageId; own.t = 0; own.met = false; run = 0; } own.t += dt;
        const h = g.heroF0(), foe = [...g.npcs.values()].some((x) => (S.isFoe(x) && x.task !== 'flee' && !x.waits && Math.hypot(x.pos.x - h.x, x.pos.z - h.z) < 40) || (!x.gone && !x.down && !x.dead && ((x.comes && !x.comes.back) || (x.charges && x.charges.left > 0))));
        if (foe) own.met = true;
        const lasts = A.filter((o) => !o.def.optional && /^(defend|survive)$/.test(o.def.type) && !o.ruleMet); if (!lasts.length) { run = 0; return; }
        const does = A.some((o) => (!o.def.optional || lasts.some((l) => (l.def.params || {}).until_objective === o.def.id)) && !o.ruleMet && !/^(defend|survive|wait)$/.test(o.def.type)), at = foe || hurt || does || S.crowdPress.on || S.rings.on || S.dangers.falls || S.dangers.front || S.dangers.rounds.size;
        if (g.cine || S.dark || g.runner.dialogue.current) return;       // (while somebody speaks the seconds do not count, and do not begin again)
        run = at ? 0 : run + dt; for (const o of lasts) { const q = H[`${c.stageId}/${o.def.id}`] || (H[`${c.stageId}/${o.def.id}`] = { s: 0, from: 0, met: false }); if (own.met && q.s === 0) q.met = true; if (run > q.s) { q.s = run; q.from = own.t - run; q.met = own.met; } } }; });
    // where the one he follows was, every 20 s of the play; does he stand on one spot for 5 minutes of the game, it is noted what is round him and what he does in the next steps, and the play is over
    await page.evaluate(() => { const g = window.__preview.game._game, L = window.__late, T = L.trail = []; let last = -1e9, at = null, since = 0;
      const step = g.step.bind(g); let t = 0; g.step = (dt) => { step(dt); t += dt; if (L.stands) return; const o = g.runner.tracker && g.runner.tracker.active && g.runner.tracker.active.find((x) => x.state === 'active' && x.def.type === 'follow'), n = o && g.sys.entities(o.def.target)[0]; if (!n) { at = null; return; }
        const k = g.f0ToKm(n.pos), h = g.f0ToKm(g.heroF0()), w = n.way || {}, one = () => `${Math.round(t)} s ${k.x.toFixed(4)}/${k.y.toFixed(4)} he ${h.x.toFixed(4)}/${h.y.toFixed(4)} v ${(n.speed || 0).toFixed(2)}${w.straight ? ' straight' : w.path ? ' path ' + w.path.length : ''}${w.none ? ' none' : ''}${w.asked ? ' asks' : ''}${w.at ? ' at' : ''}${w.aside > 0 ? ' aside' : ''} short ${w.short} look ${(w.look || 0).toFixed(2)}${n.blocked ? ' blocked ' + n.blocked.toFixed(1) : ''}`;
        if (t - last >= 20) { last = t; if (T.length < 30) T.push(one()); }
        if (!at || Math.hypot(n.pos.x - at.x, n.pos.z - at.z) > 3) { at = n.pos.clone(); since = t; L.fine = null; }
        if (t - since > 300) { const F = L.fine || (L.fine = []); F.push(one()); if (F.length > 12) { const near = [...g.npcs.values()].filter((m) => m !== n && !m.gone && m.pos.distanceTo(n.pos) < 12).map((m) => `${m.localId || m.id} ${m.task || (m.lead ? 'lead' : '')} ${m.pos.distanceTo(n.pos).toFixed(1)} m`); const S = g.scene || {}; let why = null; try { why = g.solid && g.solid.why && g.solid.why(n); } catch (e) { why = String(e); } const keys = {}; for (const q of Object.keys(n)) { const v = n[q]; if (v === null || ['number', 'boolean', 'string'].includes(typeof v)) keys[q] = typeof v === 'number' ? Math.round(v * 100) / 100 : v; }
          const goal = n.lead && n.lead.goal && g.kmToF0(n.lead.goal), dir = goal && goal.clone().sub(n.pos).setY(0).normalize(); L.stands = { target: o.def.target, fine: F, near, why, keys, toGoal: goal && Math.round(Math.hypot(goal.x - n.pos.x, goal.z - n.pos.z)), clear: goal && g.sys.ways.clear(n.pos, goal, 0.55), stepClear: dir && g.stepClear(n, dir, 0.07), trees: g.c.treeAt ? [0.3, 1, 2, 3].map((r) => !!g.c.treeAt(g.sceneOf(n.pos), r)) : null, headway: g.sys.headway && { ...g.sys.headway.counts, tick: g.sys.headway.tick }, ways: g.sys.ways.counts, talk: g.runner.dialogue.current || null, cine: !!g.cine, dark: !!g.sys.dark, cuts: g.sys.cuts.length }; } } }; });
    for (;;) {
      st = await status(); const ready = await page.evaluate(() => { const L = window.__late, F = window.__faces; if (F.ready) { const x = 'scene-' + F.ready; F.ready = null; return x; } const r = L.ready; L.ready = null; return r; });
      for (const x of await page.evaluate(() => window.__late.seen.splice(0))) seen.push(x);
      if (ready) { if (PICS) await shot(ready); else await page.evaluate(() => window.__preview.game.autopilot().pause(false)); if (process.env.DRAWS) console.log(`      draws ${ready}: ${await page.evaluate(() => { const q = window.__preview.quality(), g = window.__preview.game._game; return `${q.calls} pieces, ${Math.round(q.triangles / 1000)},000 triangles, step ${q.stepName || ''}, ${[...g.npcs.values()].filter((n) => !n.gone && n.obj && n.obj.visible).length} people there`; }).catch((e) => String(e).slice(0, 80))}`);          // (DRAWS=1, STEP=0|1|2: what the phone draws at each picture)
        if (process.env.WHO) console.log(`      ${ready}: ${await page.evaluate(() => window.__preview.game.autopilot().peek((g) => [...g.npcs.values()].filter((x) => !x.gone && !/^npc_[as]_town|walker/.test(x.id)).map((x) => { let vis = !!x.obj; for (let o = x.obj; o; o = o.parent) vis = vis && o.visible; const h = g.heroF0(); return `${x.npcId || x.id}=${x.animalId ? `${x.animalId}x${x.animal ? x.animal.m.length : 0}` : x.charId || x.spec?.char || '?'}${vis ? '' : '(hidden)'}@${Math.round(Math.hypot(x.pos.x - h.x, x.pos.z - h.z))}m`; }).join(' ') + [...g.props.values()].filter((x) => x.escort && !x.gone).map((x) => { const h = g.heroF0(); return ` with him: ${x.localId || x.id}@${Math.round(Math.hypot(x.pos.x - h.x, x.pos.z - h.z))}m`; }).join('')))}`); }
      if (process.env.TRACE) console.log('      ' + await page.evaluate(() => { const g = window.__preview.game._game, k = g.f0ToKm(g.heroF0()), B = g.sys.boat, a = window.__preview.game.autopilot(); return `${Math.round(a.simSeconds || 0)} s ${k.x.toFixed(4)}/${k.y.toFixed(4)} ${B.aboard ? 'aboard' : B.waits ? 'waits' : 'on foot'} cuts ${g.sys.cuts.length} ${a.why || ''}`; }));
      { const S = await page.evaluate(() => window.__late.stands || null); if (S) { errors.push(`${S.target} stands still for 5 minutes of the game while he follows`); console.log('      stands: ' + JSON.stringify(S).slice(0, 6000)); break; } }
      // TAP: the robot is off, the page draws its frames as for a player; the button must be there, on the screen, and the tap must start the talk
      if (st.tap) {
        const goal = st.tap, say = await page.evaluate(() => { const ap = window.__preview.game.autopilot(); return ap.peek((g, a) => { a.opts.tap = a.opts.tap.filter((x) => x !== a.tap); a.tap = null; a.on = false; return g.sys.mg ? 'a small game is open' : ''; }); });
        await page.touchscreen.tap(VW * 0.6, VH * 0.3); const sel = '.hc-btn[data-hc="context"].on', there = await page.waitForSelector(sel, { state: 'visible', timeout: 60000 }).then(() => true, () => false); await shot('mid-tap-' + goal);
        const words = there && await page.evaluate((s) => document.querySelector(s).textContent.trim(), sel); if (there) await page.tap(sel).catch((e) => errors.push('tap: ' + String(e).slice(0, 120)));
        const begun = there && await page.waitForFunction((id) => { const g = window.__preview.game._game, o = g.runner.tracker.active.find((x) => x.def.id === id); return !o || o.state !== 'active' || o.started; }, goal, { timeout: 60000 }).then(() => true, () => false);
        console.log(`      ${begun ? 'ok   ' : 'FAIL '} tap at ${goal}: ${there ? `the button says "${words}"` : 'no button on the screen'}${say ? ', ' + say : ''}, ${begun ? 'the talk begins' : 'no talk'}`); if (!begun) errors.push(`tap: no talk at ${goal}`);
        await page.evaluate(() => window.__preview.game.autopilot().peek((g, a) => { a.on = true; a.paused = false; a.progressT = a.simT; }));
      }
      if (['passed', 'failed', 'softlock'].includes(st.status) || errors.some((e) => !/^(picture|scene)/.test(e)) || Date.now() - t0 > LIMIT) break;
      await sleep(120);
    }
    face = await page.evaluate(() => ({ lines: window.__faces.lines, bad: window.__faces.bad, late: window.__faces.lateHere || 0 })); errors.push(...face.bad.map((x) => 'scene ' + x));
    await shot('end_' + st.status);
    { const v = await page.evaluate(() => window.__late.gone).catch(() => null); if (v && v.length) console.log(`      a beast went within 70 m, outside the picture or too small to be seen: ${v.length} (${v.slice(0, 6).join(', ')})`); }
    { const v = await page.evaluate(() => window.__late.vanished).catch(() => []); if (v && v.length) errors.push(`a beast vanished before his eyes: ${v.slice(0, 4).join(', ')}`); }
  } catch (e) { errors.push(String(e && e.message || e).slice(0, 300)); }
  const ok = st.status === 'passed' && !errors.length; if (!ok) bad++;
  console.log(`${ok ? 'ok   ' : 'FAIL '} ${p.id} (answer ${p.choice}${p.flags.length ? ', ' + p.flags.map((f) => f.join('=')).join(' ') : ''}): ${st.status} in ${Math.round((Date.now() - t0) / 1000)} s; ${face.lines} lines of scenes looked at for the speaker's face${face.late ? ` (${face.late} with a body that came while others spoke)` : ''}; stages ${seen.join(' > ')}${ok ? '' : ` | at ${st.stage}: ${st.why || ''} | fails ${JSON.stringify(st.fails || []).slice(0, 300)} | ${errors.join(' | ')}`}`);
  if (!ok && (st.held || st.jumps)) console.log(`      held ${JSON.stringify(st.held || null).slice(0, 700)}; ways refused ${JSON.stringify((st.jumps || {}).refused || []).slice(0, 500)}`);
  // a team that was held: the ground there, north up, 2 m a sign (. room for a team, t tight, # a wall, a letter: a thing that stops it, @ where it was held)
  if (!ok && st.held && st.held.seat && st.held.at) console.log(await page.evaluate(({ at }) => {
    const g = window.__preview.game._game, c = g.kmToF0({ x: at[0], y: at[1] }), V = c.constructor, hc = g.c.heroControls, seen = {}, names = {}; let out = '      the ground where he was held:\n';
    const wall = (q, r) => { for (let k = 0; k < 12; k++) if (g.c.wallAhead(q, new V(Math.sin(k * Math.PI / 6), 0, Math.cos(k * Math.PI / 6)), r)) return true; return false; };
    const things = []; for (const e of g.world.tiles.values()) for (const l of e.place.life || []) if (l.type === 'prop' || l.type === 'market' || l.id) things.push([e.group.position.x + l.pos[0], e.group.position.z - l.pos[1], l.id]);
    for (let dz = -44; dz <= 44; dz += 2) { let row = '      '; for (let dx = -50; dx <= 50; dx += 2) { const q = g.sceneOf(g.onGround(new V(c.x + dx, 0, c.z + dz))), b = hc.mount && hc.mount.blockedAt ? hc.mount.blockedAt(q) : null, t = things.filter((x) => Math.hypot(x[0] - q.x, x[1] - q.z) < 1.1)[0];
      if (t) { names[t[2]] = names[t[2]] || String.fromCharCode(97 + Object.keys(names).length % 26); } row += !dx && !dz ? '@' : wall(q, 0.6) ? '#' : t ? names[t[2]] : wall(q, 1.5) ? 't' : '.'; } out += row + '\n'; }
    return out + '      ' + JSON.stringify(names);
  }, { at: st.held.at }).catch((e) => 'no map: ' + String(e).slice(0, 200)));
  // held on foot: the ground there, north up, 1 m a sign (. free, , narrow, # no step from here, @ he), and how far he could walk from it
  if (!ok && st.status !== 'passed' && (st.held ? !st.held.seat : /walking to/.test(st.why || ''))) console.log(await page.evaluate(() => {
    const g = window.__preview.game._game, W = g.sys.ways, H = g.heroF0(), at = (x, z) => g.onGround(H.clone().set(x, 0, z)), way = (a, b, r) => W.clear(at(a[0], a[1]), at(b[0], b[1]), r);
    const map = (P) => { let out = ''; for (let z = -20; z <= 20; z++) { let l = '      '; for (let x = -24; x <= 24; x++) { const p = [P.x + x, P.z + z], e = [p[0] + 1, p[1]], s = [p[0], p[1] + 1]; l += !x && !z ? '@' : way(p, e, 0.1) && way(p, s, 0.1) ? (way(p, e, 0.55) && way(p, s, 0.55) ? '.' : ',') : '#'; } out += l + '\n'; } return out; };
    const roam = (P) => { const seen = new Set(['0,0']), open = [[0, 0]]; let far = 0; while (open.length && seen.size < 3000) { const [i, j] = open.shift(); far = Math.max(far, Math.hypot(i, j)); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${i + x},${j + y}`; if (!seen.has(k) && way([P.x + i, P.z + j], [P.x + i + x, P.z + j + y], 0.1)) { seen.add(k); open.push([i + x, j + y]); } } } return `${seen.size}${seen.size < 3000 ? '' : ' or more'} m2, ${Math.round(far)} m off`; };
    const o = g.runner.tracker.active.find((x) => x.state === 'active'), n = o && o.def.target && g.sys.entities(o.def.target)[0], k = g.f0ToKm(H), t = n && g.f0ToKm(n.pos), r = n && W.planNow(k, t, false);
    let out = `      the ground where he was held (${H.y.toFixed(1)} m high):\n${map(H)}      from there he can walk over ${roam(H)}; learnt spots ${W.shun.length}\n`;
    if (n) out += `      the ground round ${n.id} at ${t.x.toFixed(4)}/${t.y.toFixed(4)} (${n.pos.y.toFixed(1)} m high), who can walk over ${roam(n.pos)}:\n${map(n.pos)}      the way there: ` + JSON.stringify(r && { ok: r.ok, why: r.why, loose: r.loose, more: r.more, end: r.end, path: (r.path || []).slice(0, 12).map((p) => [+p.x.toFixed(4), +p.y.toFixed(4)]) });
    return out;
  }).catch((e) => 'no map: ' + String(e).slice(0, 200)));
  if (st.gaps) console.log(`      result ${JSON.stringify(st.result || {}).slice(0, 400)}`);
  { const rooms = await page.evaluate(() => window.__late.rooms).catch(() => []); if (rooms && rooms.length) console.log(`      room for the team: ${rooms.join('; ')}`); }
  // in a boat that comes no further: the river round him, north up, 10 m a sign (~ water for the boat, - too shallow, . land, @ he, G the goal)
  if (!ok && st.status === 'softlock') { const m = await page.evaluate(() => { const g = window.__preview.game._game, B = g.sys.boat; if (!B || !B.on) return ''; const h = g.heroF0(), goal = B.goalAt(), V = h.constructor, k = g.f0ToKm(h); let out = `      the river round km ${k.x.toFixed(3)}/${k.y.toFixed(3)}, ${B.aboard ? 'aboard' : B.waits ? 'waits for the boat' : 'landed'}, he stands ${B.wet(h) ? 'on water' : 'on the ground'}\n`;
    for (let z = -200; z <= 200; z += 10) { let row = '      '; for (let x = -200; x <= 200; x += 10) { const q = new V(h.x + x, 0, h.z + z), y = g.ground(q); row += !x && !z ? '@' : goal && Math.abs(goal.x - q.x) <= 5 && Math.abs(goal.z - q.z) <= 5 ? 'G' : y === null || y === undefined ? '?' : B.wet(q) ? '~' : y < 0.65 ? '-' : '.'; } out += row + '\n'; } return out; }).catch((e) => 'no map: ' + String(e).slice(0, 200)); if (m) console.log(m); }
  { const T = await page.evaluate(() => window.__late.trail).catch(() => null); if (!ok && T && T.length) console.log('      the followed one: ' + T.join(' | ')); }
  if (st.status !== 'passed' && /waiting for/.test(st.why || '')) console.log('      who does not come: ' + await page.evaluate(() => { const g = window.__preview.game._game, h = g.f0ToKm(g.heroF0()), o = g.runner.tracker.active.find((x) => x.state === 'active'); return `he ${h.x.toFixed(4)}/${h.y.toFixed(4)}; ` + g.sys.entities(o.def.target).map((n) => { const k = g.f0ToKm(n.pos), w = n.way || {}; return JSON.stringify({ id: n.localId || n.id, at: [+k.x.toFixed(4), +k.y.toFixed(4)], task: n.task, escort: n.escort, held: !!n.heldDown, down: !!n.down, ai: !!n.ai, busy: n.acting || null, speed: n.speed, blocked: n.blocked, solid: g.solid && g.solid.on ? g.solid.why && g.solid.why(n) : null, way: { none: w.none, straight: w.straight, path: w.path && w.path.length, asked: !!w.asked, at: w.at, fails: w.fails, short: w.short, more: w.more, goal: w.goal && [w.goal.x, w.goal.z] } })
    + (() => { const W = g.sys.ways, H = g.heroF0(), r = W.planNow(k, h, false), one = (r) => r && JSON.stringify({ ok: r.ok, more: r.more, why: r.why, loose: r.loose, short: r.end && Math.round(Math.hypot(r.end.x - h.x, r.end.y - h.y) * 1000), corners: r.path && r.path.map((p) => [+p.x.toFixed(4), +p.y.toFixed(4)]) }); let map = '';
      for (let z = -12; z <= 12; z++) { let l = ''; for (let x = -14; x <= 14; x++) { const m = { x: (n.pos.x + H.x) / 2 + x, z: (n.pos.z + H.z) / 2 + z }, a = g.onGround(H.clone().set(m.x, 0, m.z)), b = g.onGround(H.clone().set(m.x + 1, 0, m.z)), c = g.onGround(H.clone().set(m.x, 0, m.z + 1)); l += Math.hypot(m.x - H.x, m.z - H.z) < 0.71 ? 'H' : Math.hypot(m.x - n.pos.x, m.z - n.pos.z) < 0.71 ? 'B' : W.clear(a, b, 0.1) && W.clear(a, c, 0.1) ? (W.clear(a, b, 0.55) && W.clear(a, c, 0.55) ? '.' : ',') : '#'; } map += '\n        ' + l; }
      return `\n        straight ${W.clear(n.pos, H, 0.55)} / narrow ${W.clear(n.pos, H, 0.1)}; plan ${one(r)}; back ${one(W.planNow(h, k, false))}${map}`; })(); }).join(' '); }).catch((e) => String(e).slice(0, 200)));
  // a team on a tight spot: could a player get it out?  The stick held 8 s to each of 8 sides, for 8 ways the team may stand
  if (process.env.STICK || (!ok && st.held && st.held.seat)) console.log('      m the team gets with the stick held 8 s to each of 8 sides: ' + await page.evaluate((spot) => {
    const g = window.__preview.game._game, m = g.c.heroControls.mount, x = m.riding ? m.horse : m.chariot; if (!x) return 'no team'; const p0 = spot ? g.sceneOf(g.onGround(g.kmToF0({ x: spot[0], y: spot[1] }))) : x.pos.clone(), y0 = x.yaw, home = x.pos.clone(), out = [];
    for (let j = 0; j < 8; j++) {
      const y1 = y0 + j * Math.PI / 4, row = [];
      for (let k = 0; k < 8; k++) {
        const a = y1 + k * Math.PI / 4, dir = p0.clone().set(Math.sin(a), 0, Math.cos(a)); x.pos.copy(p0); x.yaw = y1; x.speed = 0; m.gait = 0; m.back = 0; m.tight = 0; m.heldT = 0; let far = 0;
        for (let i = 0; i < 240; i++) { if (m.gait < 1) m.gait = 1; g.state.blocked = ''; m.drive(1 / 30, { dir, mag: 1, hold: true }); far = Math.max(far, x.pos.distanceTo(p0)); }
        row.push(far.toFixed(1) + (far < 3 ? ' ' + g.state.blocked : ''));
      }
      out.push(`yaw ${y1.toFixed(2)}: ${row.join(' | ')}`);
    }
    x.pos.copy(home); x.yaw = y0; return '\n        ' + out.join('\n        ');
  }, process.env.AT ? process.env.AT.split(',').map(Number) : null).catch((e) => String(e).slice(0, 200)));
  { const lifts = await page.evaluate(() => Object.fromEntries(Object.entries(window.__preview.game._game.autopilot.lifts || {}).map(([k, v]) => [k, v.s ?? null]))).catch(() => ({})); if (Object.keys(lifts).length) console.log(`      ${Object.values(lifts).every((x) => x !== null && x <= 5) ? 'ok   ' : 'SLOW '} from 4 m away to on his shoulder (s; at most 5): ${JSON.stringify(lifts)}`); }
  if (process.env.TRACE) for (const l of await page.evaluate(() => window.__trace || []).catch(() => [])) console.log('      reins ' + l);
  // (a goal that took over 100 s: where he was every 10 s, second/x/y in metres, and how far behind him the one was whom he brings)
  if (process.env.HONEST === '1') for (const l of await page.evaluate(() => Object.entries(window.__late.spent).filter(([k, v]) => v > 100 && !/mark/.test(k)).map(([k]) => `${k}: ${(window.__late.trail[k] || []).join(' ')}`)).catch(() => [])) console.log(`      way of ${l}`);
  { const P = Object.entries(await page.evaluate(() => window.__late.prana).catch(() => null) || {}), hurt = P.filter(([, q]) => q.low < 99.95), n = P.reduce((a, [, q]) => a + q.fell, 0);
    if (P.length) console.log(`      prana, the lowest of each stage: ${hurt.map(([k, q]) => `${k} ${q.low <= 0 ? '0 (lay there)' : Math.max(0.1, q.low).toFixed(1)}${q.met.length ? ` GOAL MET WHILE HE LAY THERE: ${q.met.join(', ')}` : ''}`).join(', ') || 'never hurt'}${hurt.length && hurt.length < P.length ? ', the others 100' : ''}; he fell ${n} time${n === 1 ? '' : 's'}`); }
  { const E = Object.entries(await page.evaluate(() => window.__late.holds).catch(() => null) || {}), long = E.filter(([k, q]) => q.met && q.s > EMPTY_S && !HOLDS_KNOWN[`${p.id}/${k}`]); if (long.length && process.env.HONEST === '1') bad += ok ? 1 : 0;
    if (E.length) console.log(`      ${long.length ? 'EMPTY' : 'ok   '} ${p.id}, holds, the longest time with nobody near who fights and nothing to do (at most ${EMPTY_S} s after foes were there): ${E.map(([k, q]) => `${k} ${Math.round(q.s)} s${q.s > 1 ? ` from second ${Math.round(q.from)} of the stage` : ''}${q.met ? '' : ' (no foe had come yet)'}${HOLDS_KNOWN[`${p.id}/${k}`] ? ` (known: ${HOLDS_KNOWN[`${p.id}/${k}`]})` : ''}`).join(', ')}`); }
  // what the robot did for him that a thumb cannot do, or needs a look (he talked past somebody nearer, no answer was open): a win by it is no proof
  { const L = await page.evaluate(() => { const g = window.__preview.game._game, p = g.sys.crowdPress; return p ? p.log : []; }).catch(() => []); if (L.length) console.log(`      who pressed on him: ${L.join('; ')}`); }          // (did they come at all?)
  { const L = await page.evaluate(() => { const f = window.__preview.game._game.sys.fights; return f && f.log ? f.log.filter((x) => /unseen|alarm|group/.test(x)) : []; }).catch(() => []); if (L.length) console.log(`      the fights: ${L.join('; ').slice(0, 400)}`); }
  { const L = await page.evaluate(() => (window.__late && window.__late.eyes) || []).catch(() => []); if (L.length) console.log(`      who saw him: ${L.join(' | ').slice(0, 1600)}`); }
  if (process.env.HONEST === '1') { const H = Object.entries(st.notes || {}).filter(([k]) => !/^(journey|on-foot|stealth-bolt)$/.test(k)); console.log(`      help by the robot: ${H.length ? H.map(([k, v]) => `${k} (${String(v).slice(0, 160)})`).join('; ') : 'none'}${(st.prereqs || []).length ? `; given before the start: ${st.prereqs.length}` : ''}`); }
  if (process.env.HONEST === '1') console.log(`      game time ${st.simSeconds} s; each stage from second ${JSON.stringify(st.stageAt || {})}; jumps ${st.teleports}, road skipped ${st.skippedKm} km; longest: ${(await page.evaluate(() => Object.entries(window.__late.spent).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${Math.round(v)} s ${k}`)).catch(() => [])).join(' | ')}`);
  await ctx.close().catch(() => {});
}
await browser.close(); server.close?.();
console.log(bad ? `FAILED: ${bad} of ${plays.length} plays` : `PASSED: ${plays.length} plays`); process.exit(bad ? 1 : 0);
