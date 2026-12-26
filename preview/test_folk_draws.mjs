// What a crowd that a mission puts down (src/game/folk_groups.js, the rows of big_scenes.js) costs in the picture on the phone, in the REAL page: the stage
// is played, its scenes too, and at some moments the same instant is drawn with these people and without.  At most 99 draws and 495,000 triangles at the
// worst moment, 90 and 450,000 in the middle one of all.  A picture that is over also without them is written down as not theirs.
// Of three pictures one after the other the heaviest counts (the sun's map is drawn in every second one only).
// Pictures: out/folk_draws/<mission>_<step>_<nr>.jpg, to be looked at.        STEPS=0,2: the phone's steps (quality.js).  VIEWS=<how many moments>
// <stage>: garlands+arrival enters the first one before it, so that whoever it put down stands there too (Vidura, the townswoman).
//   node test_folk_draws.mjs        PLAYS=<mission>/<stage>/<place>/<chapter>/<thing>+<thing>,...
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs'; import { known, tellKnown } from './known_points.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', 'folk_draws'); fs.mkdirSync(OUT, { recursive: true });
const STEPS = (process.env.STEPS || '0,2').split(','), VIEWS = +(process.env.VIEWS || 9), WORST = [99, 495], USUAL = [90, 450], sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PLAYS = (process.env.PLAYS || 'ch06_a_bride_comes_to_hastinapura/garlands+arrival/loc_hastinapura_palace_gate/6/street_crowd+street_front').split(',').map((x) => x.split('/'));
let failed = 0; const check = (what, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d !== undefined ? ' ' + JSON.stringify(d) : ''}`); };
const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [id, stage, at, chapter, list] of PLAYS) for (const step of STEPS) {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }); page.setDefaultTimeout(600000); const errs = [], rows = [], notes = []; let early = []; const things = list.split(/[+*]/); page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  try {
    await page.goto(`http://127.0.0.1:${server.address().port}/?q=phone&step=${step}&mission=${id}`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && window.__preview.game && (window.__preview.ready || window.__preview.errors.length));
    await page.evaluate(async ([id, stage, at, ch]) => { const W = window.__preview, G = W.game._game; G.progress.chapter = +ch; W.game.teleport(at, 2); if (G.world.land) await G.world.land.ready(G.f0ToKm(G.heroF0()), 20000).catch(() => {}); G.triggers.accept(id); W.game.teleport(at, 2);
      for (const s of stage.split(/[+*]/)) { W.game.card.enterStage(s); for (let i = 0; i < 20; i++) G.step(0.05); } W.game.autopilot({ simPerFrame: 0.05, realMsPerFrame: 60, honest: true, choice: 0, retries: 3 }); G.autopilot.paused = true; }, [id, stage, at, chapter]);
    // (a moment counts when its picture is settled: in a scene 14 pictures after the cut, and the look behind the walls has answered.  The pictures before that are written down apart, for each shot)
    await page.evaluate(() => { const W = window.__preview, T = W.three, G = W.game._game, H = T.townHidden, R = T.renderer, L = T.look, was = L.render, E = window.__early = new Map(); window.__calm = () => !G.cine || H.age >= 14 && !H.asks; window.__measuring = false;
      L.render = function (...a) { const v = was.apply(L, a); if (G.cine && !window.__measuring && !window.__calm()) { const e = E.get(H.stats.shots) || { pictures: 0, over: 0, worst: [0, 0] }, i = [R.info.render.calls, Math.round(R.info.render.triangles / 1000)]; e.pictures++; if (i[0] > 99 || i[1] > 495) { e.over++; } e.worst = [Math.max(e.worst[0], i[0]), Math.max(e.worst[1], i[1])]; E.set(H.stats.shots, e); } return v; }; });
    await sleep(8000); const t0 = Date.now(); let was = -9;
    while (rows.length < VIEWS && Date.now() - t0 < 420000) {
      await page.evaluate(() => { window.__preview.game._game.autopilot.paused = false; });
      await page.waitForFunction((t) => { const G = window.__preview.game._game; return G.simT >= t || !G.runner.ctx; }, was + 5, { timeout: 120000, polling: 100 }).catch(() => {});
      const r = await page.evaluate(async ([things, stage]) => {
        const W = window.__preview, G = W.game._game; G.autopilot.paused = true; if (!G.runner.ctx || G.runner.ctx.stageId !== stage.split(/[+*]/).pop()) return { not: G.runner.ctx ? G.runner.ctx.stageId : 'no mission' };
        const X = [...G.props.values()].filter((x) => things.includes(x.localId) && !x.gone), folk = [...G.npcs.values()].filter((n) => !n.gone && n.folk && !n.folk.own && X.includes(n.folk.G.p)), look = W.three.look, R = W.three.renderer, orig = look.render, own = [...X.flatMap((x) => [x.obj, x.look]), ...folk.map((n) => n.obj)].filter(Boolean); let off = false, L = [];
        look.render = function (...a) { const put = off ? own.filter((o) => o.visible) : []; for (const o of put) o.visible = false; const v = orig.apply(look, a); for (const o of put) o.visible = true; L.push([R.info.render.calls, Math.round(R.info.render.triangles / 1000)]); return v; };
        const shot = async (o) => { off = o; const ask = async (n) => { L = []; for (let i = 0; i < 200 && L.length < n; i++) { G.autopilot.renderLeft = 8; if (W.draw) W.draw(8); await new Promise((r) => setTimeout(r, 60)); } }; await ask(2); await ask(3); return [Math.max(0, ...L.map((x) => x[0])), Math.max(0, ...L.map((x) => x[1]))]; };
        for (let i = 0; i < 40 && !window.__calm(); i++) { G.autopilot.renderLeft = 2; if (W.draw) W.draw(2); await new Promise((r) => setTimeout(r, 100)); } const calm = window.__calm(); window.__measuring = true;
        const without = await shot(true), all = await shot(false); delete look.render; if (look.render !== orig) look.render = orig; window.__measuring = false;
        return { t: G.simT, calm, with: all, without, things: X.length, people: folk.length, scene: !!G.cine, whole: [['hero', G.c.hero], ...[...G.npcs.values()].map((n) => [n.localId || n.id, n])].filter(([, p]) => p && p.rig && p.rig.far && p.rig.detailOn !== false && p.rig.root.visible && p.obj.visible).map(([id]) => id), talk: G.runner.dialogue.current || undefined };
      }, [things, stage]);
      if (r.not) { notes.push(r.not); was += 5; if (rows.length) break; continue; }
      was = r.t; rows.push(r); console.log(`INFO ${id}, step ${step}, ${JSON.stringify({ ...r, t: Math.round(r.t) })}`); await page.screenshot({ path: path.join(OUT, `${id}_${step}_${rows.length}.jpg`), type: 'jpeg', quality: 80 });
    }
  early = await page.evaluate(() => [...window.__early].map(([shot, e]) => ({ shot, ...e })));
  } catch (e) { errs.push(String(e).slice(0, 300)); }
  const name = `${id}/${stage.split(/[+*]/).pop()}`;
  const over = (a, m) => a[0] > m[0] || a[1] > m[1], mid = (f) => rows.map(f).sort((a, b) => a - b)[rows.length >> 1] || 0, usual = [mid((r) => r.with[0]), mid((r) => r.with[1])], bare = [mid((r) => r.without[0]), mid((r) => r.without[1])], most = (f) => rows.reduce((a, r) => Math.max(a, f(r)), 0);
  const d = { moments: rows.length, worst: [most((r) => r.with[0]), most((r) => r.with[1])], worst_without: [most((r) => r.without[0]), most((r) => r.without[1])], usual, usual_without: bare, they_add: [most((r) => r.with[0] - r.without[0]), most((r) => r.with[1] - r.without[1])] };
  check(`${id}: at step ${step} there were moments with them in the picture`, rows.length > 2 && rows.some((r) => r.with[0] > r.without[0] && r.things === things.length), d);
  check(`${id}: at step ${step} nothing goes over ${WORST[0]} draws and ${WORST[1]},000 triangles because of them`, !rows.some((r) => over(r.with, WORST) && !over(r.without, WORST) && !known('folk_draws', name, step, r.with, [r.with[0] - r.without[0], r.with[1] - r.without[1]])), rows.filter((r) => over(r.with, WORST)).map((r) => ({ with: r.with, without: r.without })));
  const some = rows.filter((r) => over(r.with, WORST)), few = some.filter((r) => r.with[0] <= 105 && r.with[1] < 450), old = some.filter((r) => !few.includes(r) && known('folk_draws', name, step, r.with));          // (an exception, as in test_scene_bodies: up to 105 draws where the picture has under 450,000 triangles)
  check(`${id}: at step ${step} the whole picture is never over ${WORST[0]} draws and ${WORST[1]},000 triangles, whoever causes it (up to 105 draws under 450,000; a known point up to its own limit)`, some.every((r) => few.includes(r) || old.includes(r)), d.worst); for (const r of old) tellKnown('folk_draws', name, step, r.with); if (few.length) console.log(`INFO ${id}: moments that use the exception: ${JSON.stringify(few.map((r) => [r.t, r.with]))}`);
  // (the draws and the triangles of one and the same moment, not the middle of each: 90 and 450,000, or up to 96 draws, the plan of a scene, with 400,000 at the most: a few draws more with few triangles cost a phone less than 90 with 450,000)
  const heavy = (a) => over(a, USUAL) && over(a, [96, 400]), many = rows.filter((r) => heavy(r.with) && !heavy(r.without)); check(`${id}: at step ${step} the usual picture has at most ${USUAL[0]} draws and ${USUAL[1]},000 triangles with them (or 96 and 400,000), or has not without them either`, many.length <= rows.length >> 1, { usual, bare, over_in: `${many.length} of ${rows.length} moments` });
  check(`${id}: at step ${step} every moment was taken in a settled picture`, rows.every((r) => r.calm), rows.filter((r) => !r.calm).length);
  const long = early.filter((e) => e.over > 10); console.log(`INFO ${id}: before the picture has settled after a cut, the heaviest shots: ${JSON.stringify(early.sort((a, b) => b.over - a.over || b.worst[1] - a.worst[1]).slice(0, 6))}`);
  check(`${id}: at step ${step} no shot has more than ten pictures over ${WORST[0]} draws or ${WORST[1]},000 triangles before it has settled`, !long.length, long);
  check(`${id}: no error on the page`, !errs.length, errs.length ? errs : undefined); if (rows.length < VIEWS) console.log(`INFO ${id}: ${rows.length} moments; between them ${JSON.stringify([...new Set(notes)])}`); await page.close();
}
await browser.close(); server.close?.(); console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
