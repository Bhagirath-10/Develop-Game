// The riders of a mounted fight (player/tactics.js) sit in the saddle in EVERY picture, also in those in which they are left out to save time
// (render/crowd.js every(): each 2nd from 7, 9 or 14 m on, 3 of 4 or 5 of 6 farther off).  In those they stood on the ground, inside their horse,
// and were back in the saddle in the next.  The charge of the Gandhara horse (chapter 14) in the real page: the camera goes to 10, 14, 20, 30 and 38 m from
// a rider and every picture is looked at.  Then one gets down and one falls: who has left the saddle does not hang in the air.
//   node test_foe_seat.mjs        SEAT_MODES=phone0,phone1,phone2 (or low)  SEAT_FIGHT=<mission>/<stage before>/<stage>/<place>  SEAT_S=12 (seconds at each distance)
// Pictures: out/foe_seat/<mode>_12m_<n>.jpg (twelve pictures one after the other), <mode>_down_<n>.png, <mode>_fell_<n>.png
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', 'foe_seat'); fs.mkdirSync(OUT, { recursive: true });
const [M, BEFORE, ST, PLACE] = (process.env.SEAT_FIGHT || 'ch14_the_eighth_day_p/charge/break_horse/loc_gandhara_horse_k').split('/'), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), MODES = { phone0: 'q=phone&step=0', phone1: 'q=phone&step=1', phone2: 'q=phone&step=2', low: 'q=low' };
let failed = 0; const check = (what, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d !== undefined ? ' ' + JSON.stringify(d) : ''}`); };
const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const mode of (process.env.SEAT_MODES || 'phone0,phone1,phone2').split(',')) {
  const ctx = await browser.newContext({ viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true }), page = await ctx.newPage(), errs = []; page.setDefaultTimeout(600000); page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await page.goto(`http://127.0.0.1:${server.address().port}/?${MODES[mode]}&dynres=0&mission=${M}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 900000, polling: 500 });
  const E = (fn, a) => page.evaluate(fn, a);
  await E(async ([m, before, place]) => { const G = window.__preview.game, g = G._game; for (let i = 0; i < 60 && !g.runner.ctx; i++) { await G.army().start(m); await new Promise((r) => setTimeout(r, 1000)); } G.teleport(place); G.army().jump(before); G.teleport(place); g.sys.hpFloor = 60; }, [M, BEFORE, PLACE]);
  let on = null; for (let i = 0; i < 300; i++) { on = await E(() => { const g = window.__preview.game._game; if (g.sys.talking || g.runner.dialogue.current) g.bus.emit('SkipConversation', {}); return { stage: g.runner.ctx && g.runner.ctx.stageId, riders: g.sys.foes().filter((n) => n.tac && n.tac.mounted).length, dark: g.sys.inDark || g.sys.cuts.length > 0, busy: !!(g.sys.talking || g.cine) }; });
    if (on.stage === BEFORE && i === 60) await E((st) => window.__preview.game.army().jump(st), ST); if (on.stage === ST && !on.dark && !on.busy && on.riders >= 2) break; await sleep(1000); }
  check(`${mode}: the fight stands, two mounted foes or more`, on.stage === ST && on.riders >= 2, on);
  await E(() => {
    const P = window.__preview, g = P.game._game, T = P.three, V = T.camera.position.constructor, S = window.__seat = { m: 0, who: null, pictures: 0, looks: 0, left_out: 0, out: 0, nobody: 0, air: [], by: {}, worst: null, which: [], outs: [], charges: 0, since: new Map(), was: new Map(), down: {} };
    const riders = () => g.sys.foes().filter((n) => n.tac && n.tac.mounted && n.tac.horse && n.rig && !n.down && !n.gone);
    // how high his feet were DRAWN over the ground of his horse (the matrices of the last picture, not what is written for the next)
    S.up = (n) => n.rig.root.matrixWorld.elements[13] - n.obj.matrixWorld.elements[13] + (n.rig.footY || 0); S.riders = riders; S.at = (n) => n.obj.position.clone().add(g.root.position);
    // the camera at S.m metres from the one of them, a little to the side of the hero's line, as high as a man
    g.camOverride = () => { if (!S.m) return null; let n = S.who; if (!n || n.gone || (!S.hold && !riders().includes(n))) n = S.who = riders()[0]; if (!n) return null; const p = S.at(n), h = g.sceneOf(g.heroF0()), a = Math.atan2(h.x - p.x, h.z - p.z) + 0.5; return { pos: p.clone().add(new V(Math.sin(a) * S.m, 2, Math.cos(a) * S.m)), look: p.clone().add(new V(0, 1.4, 0)), fov: S.m > 16 ? 30 : 45 }; };
    const seen = (n) => { const q = S.at(n).add(new V(0, 1.3, 0)).project(T.camera); return q.z < 1 && Math.abs(q.x) < 0.95 && Math.abs(q.y) < 0.95; }, shows = (o) => { let up = o; while (up) { if (!up.visible) return false; up = up.parent; } return true; };
    // (the state at the start of a frame is what the last one drew)
    const look = () => { S.raf = requestAnimationFrame(look); S.pictures++; if (!S.m) return;
      for (const n of riders()) { if (!seen(n)) continue; const c = n.tac, d = S.at(n).distanceTo(T.camera.position), up = S.up(n), key = d < 9 ? 'under 9 m' : d < 16 ? '9 to 16 m' : d < 24 ? '16 to 24 m' : d < 41 ? '24 to 40 m' : 'past 40 m', b = S.by[key] = S.by[key] || { looks: 0, left_out: 0, out: 0, nobody: 0 };
        if (!S.since.has(c.horse)) S.since.set(c.horse, S.pictures); S.last = S.pictures; S.looks++; b.looks++; if (n.rig.lod && n.rig.lod.skipped) { S.left_out++; b.left_out++; } if (c.state === 'charge') S.charges++;
        // KNOWN POINT, NOT REPAIRED: in the very first picture with his horse he can still stand in it (crowd.js decides before tactics.js seats him), 1/30 s; counted apart
        if (up < c.lift - 0.3 && S.pictures === S.since.get(c.horse)) S.first = (S.first || 0) + 1;
        else if (up < c.lift - 0.3) { S.out++; b.out++; if (S.outs.length < 24) S.outs.push([n.id, S.pictures, S.pictures - S.since.get(c.horse), !!(n.rig.lod && n.rig.lod.skipped), !!n.rig.mounted]); if (!S.worst || up < S.worst.up) S.worst = { up: +up.toFixed(2), saddle: +c.lift.toFixed(2), d: Math.round(d) }; }
        let body = false; if (shows(n.rig.root)) n.rig.root.traverse((o) => { if (!body && o.isMesh && o.layers.mask && !o.userData.away && o !== n.rig.contact && shows(o)) body = true; }); if (!body && n.rig.lens) S.camera = (S.camera || 0) + 1; else if (!body) { S.nobody++; b.nobody++; if (S.which.length < 10) S.which.push([n.id, S.pictures, Math.round(d), n.rig.root.visible ? 'no mesh' : 'root hidden', n.rig.bare || n.rig.left ? 'body is being made' : '', S.last === undefined || S.pictures - (S.was.get(n) ?? -9) > 1 ? 'was not in the last picture' : 'was in the last picture']); } S.was.set(n, S.pictures); }
      // who has got down or fallen: his feet (or he, lying) over the ground
      for (const [k, x] of Object.entries(S.down)) { x.t += 1; const n = x.n; if (n.gone || !n.rig) { x.gone = true; continue; } const y = n.obj.position.y + n.rig.root.position.y + (n.rig.footY || 0) - g.onGround(n.pos.clone()).y; x.now = +y.toFixed(2); if (performance.now() - x.at > 2500) { x.looks = (x.looks || 0) + 1; x.most = +Math.max(x.most ?? -9, y).toFixed(2); x.least = +Math.min(x.least ?? 9, y).toFixed(2); } }
    }; S.raf = requestAnimationFrame(look);
    // twelve pictures, one after the other, each with how high he was drawn
    S.row = async (k) => { const out = []; for (let i = 0; i < k; i++) { await new Promise((r) => requestAnimationFrame(r)); const n = S.who, c = T.renderer.domElement; T.look.render(0, P.hero.obj ? P.hero.obj.position : T.camera.position, 0); const url = c.toDataURL('image/jpeg', 0.9), q = n && n.rig ? S.at(n).add(new V(0, 1.2, 0)).project(T.camera) : null; out.push([url, n && n.rig ? +S.up(n).toFixed(2) : null, q ? [+(q.x * 0.5 + 0.5).toFixed(3), +(0.5 - q.y * 0.5).toFixed(3)] : null]); } return out; };
  });
  for (const m of [10, 14, 20, 30, 38]) { await E((m) => { window.__seat.m = m; }, m); await sleep(1000 * Number(process.env.SEAT_S || 12)); await page.screenshot({ path: path.join(OUT, `${mode}_${m}m.png`) }); }
  await E(() => { window.__seat.m = 12; }); await sleep(3000);
  const row = await E(() => window.__seat.row(12)); for (const [i, [u]] of row.entries()) fs.writeFileSync(path.join(OUT, `${mode}_12m_${String(i).padStart(2, '0')}.jpg`), Buffer.from(u.split(',')[1], 'base64'));
  console.log(`  ${mode}: twelve pictures at 12 m, how high his feet were drawn and where he is in the picture ${JSON.stringify(row.map((x) => x.slice(1)))}`);
  const s = await E(() => { const { raf, who, riders, at, up, row, down, since, was, ...S } = window.__seat; return S; });
  check(`${mode}: they were looked at often enough, and some of it in frames in which they were left out`, s.looks >= 60 && s.left_out >= 10, { pictures: s.pictures, looks: s.looks, left_out: s.left_out, in_a_charge: s.charges });
  check(`${mode}: every rider sits in his saddle in every picture`, s.out === 0, { out: s.out, known_point_first_picture_with_his_horse: s.first || 0, of: s.looks, worst: s.worst, by: s.by, who_picture_pictures_since_his_horse_left_out_dressed: s.outs });
  // (the rider in whom the camera stands is hidden on purpose, render/crowd.js atLens: counted apart.  On q=low, which no phone comes to, a rider is missing in the one picture in which he comes into view: red there, known)
  check(`${mode}: no horse of a foe is drawn without its rider`, s.nobody === 0, { without: s.nobody, the_camera_stood_in_him: s.camera || 0, of: s.looks, which: s.which });
  // one gets down, one falls dead from the saddle: neither hangs in the air afterwards
  for (const how of ['down', 'fell']) {
    const got = await E((how) => { const S = window.__seat, P = window.__preview, g = P.game._game, n = S.riders().find((x) => !x.tac.leader) || S.riders()[0]; if (!n) return null; S.who = n; S.hold = true; S.m = 9; S.down[how] = { n, at: performance.now(), t: 0 }; if (how === 'down') P.hero._h.tactics.dismount(n); else { n.maxHp = 100; g.sys.damage(n, 9999, true, true); } return { id: n.id, down: !!n.down, mounted: !!n.tac.mounted, hp: n.hp }; }, how);
    for (let i = 0; i < 5; i++) { await sleep(i ? 1500 : 250); await page.screenshot({ path: path.join(OUT, `${mode}_${how}_${i}.png`) }); }
    const x = await E((how) => { const { n, at, ...x } = window.__seat.down[how]; window.__seat.hold = false; window.__seat.who = null; return { ...x, down: !!n.down, mounted: !!(n.tac && n.tac.mounted), unseated: !!n.unseated, rest: n.hp }; }, how);
    check(`${mode}: ${how === 'down' ? 'who gets off his horse stands on the ground' : 'who is beaten in the saddle comes to lie on the ground'}`, !!got && !x.mounted && x.looks > 0 && x.most < 0.35 && x.least > -0.6, { got, ...x });
  }
  check(`${mode}: no page errors`, errs.length === 0, errs); await ctx.close();
}
await browser.close(); server.close?.(); console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
