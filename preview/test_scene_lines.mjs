// A scene of a mission line by line as the player sees it: one picture for each spoken line, how many pieces and triangles it costs, and
// who stands near.  A line of a scene must have a speaker in the picture's neighbourhood; the look of it is for the eyes.
//   CITY=1: with the town's own people, as a player has them (town_people.mjs).
//   STEP=0,2: the phone's steps.  <stage>: a*b (or a+b, not on the GitHub line) enters a before b, so that whoever a put down stands there too (without it the numbers are too kind)
//   SCENES=<mission>:<stage>:<place to stand>[:<scene>[:<whom he looks at>]][;...] node test_scene_lines.mjs      pictures in out/scene_lines/      ('/' works like ';')
// (the first line may take two minutes to come where the pictures are slow: the fade before it goes by pictures)
// With whom he looks at: first pictures 6, 16 and 30 s into the stage as the player stands there; then the scene, if one is named (else the stage's own).
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs'; import { cityOn, townNow } from './town_people.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'scene_lines'); fs.mkdirSync(OUT, { recursive: true });
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const LIST = (process.env.SCENES || '').split(/[;/]/).filter(Boolean).flatMap((s) => { const [m, stage, at, conv, look] = s.split(':'); return (process.env.STEP || '0').split(',').map((step) => ({ m, stage, at, conv, look, step })); }), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = LIST.length ? 0 : 1; const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
// one picture's pieces by whom they belong to: the persons with what they hold and ride, the rest by the thing under the scene's root
const whoMakes = () => new Promise((ok) => { const P = window.__preview, G = P.game._game, R = P.three.renderer, was = R.renderBufferDirect, own = new Map(); for (const x of G.npcs.values()) own.set(x.obj, x.localId || x.npcId || x.id); own.set(G.c.hero.obj, 'hero'); const n = new Map();
  R.renderBufferDirect = function (cam, sc, geo, mat, o, grp) { const b = this.info.render, t0 = b.triangles, c0 = b.calls; was.call(this, cam, sc, geo, mat, o, grp); let w = null, path = []; for (let p = o; p; p = p.parent) { if (own.has(p)) { w = own.get(p); break; } if (p.name) path.push(p.name); } const k = (cam && cam.isPerspectiveCamera ? '' : 'SUN ') + (w || path.slice(-3)[0] || o.type), e = n.get(k) || [0, 0]; e[0] += b.calls - c0; e[1] += b.triangles - t0; n.set(k, e); };
  const f = P.frames, look = () => { if (P.frames < f + 2) { setTimeout(look, 20); return; } R.renderBufferDirect = was; const l = [...n].sort((x, y) => y[1][0] - x[1][0]), d = P.frames - f; ok(`(${d} pictures) ` + l.slice(0, 70).map(([k, [c, t]]) => `${k} ${(c / d).toFixed(1)}/${Math.round(t / d / 1000)}`).join(' · ') + ` · all ${(l.reduce((s, x) => s + x[1][0], 0) / d).toFixed(0)}`); }; look(); });
for (const [n, c] of LIST.entries()) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }), page = await ctx.newPage(); page.setDefaultTimeout(240000); page.on('pageerror', (e) => { failed++; console.log('PAGE ERROR ' + String(e).slice(0, 200)); });
  const E = (f, a) => page.evaluate(f, a), shot = async (t) => { const f = await E(() => window.__preview.frames); await page.waitForFunction((x) => window.__preview.frames >= x, f + 5, { timeout: 120000 }); await page.screenshot({ path: path.join(OUT, `${n}_${c.stage.replace(/[^\w-]+/g, '-')}_${t}.jpg`), type: 'jpeg', quality: 80 }); const q = await E(() => { const q = window.__preview.quality(); return [q.calls, Math.round(q.triangles / 1000)]; }); console.log(`      ${t}: ${q[0]} pieces, ${q[1]},000 triangles`); if (cityOn) console.log(`        town: ${JSON.stringify(await townNow(page))}`); if (q[0] > 99 || q[1] > 495 || process.env.WHO) console.log('        who makes it (pieces, thousands of triangles; the sun\'s map apart): ' + await E(whoMakes)); return q; };
  try {
    const ch = JSON.parse(fs.readFileSync(path.join(HERE, '../game/missions', c.m + '.json'), 'utf8')).chapter;
    await page.goto(`http://127.0.0.1:${server.address().port}/?q=phone&step=${c.step}&mission=${c.m}${cityOn}`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && window.__preview.game && (window.__preview.ready || window.__preview.errors.length));
    await E(async ([c, ch]) => { const W = window.__preview, G = W.game._game; G.progress.chapter = ch; W.game.teleport(c.at, 1); if (G.world.land) await G.world.land.ready(G.f0ToKm(G.heroF0()), 30000).catch(() => {}); G.triggers.accept(c.m); G.step(0.05); W.game.teleport(c.at, 1); G.step(0.05); const all = c.stage.split(/[+*]/), nap = (ms) => new Promise((r) => setTimeout(r, ms));
      // (a stage that begins with a fade puts its people down only after it, and the fade goes by pictures: the next stage waits until this one runs and it is light)
      const begun = async (last) => { const R = G.runner, D = R.dialogue; let light = 0; for (const T = Date.now(); Date.now() - T < 120000 && light < 8;) { if (!last && D.current) G.bus.emit('SkipConversation', {}); const ok = (R.phase === 'running' || (last && D.current)) && !G.sys.inDark; light = ok ? light + 1 : 0; await nap(200); } return light >= 8; };
      // (accept() has begun the first stage already: entered a second time its people came a second time, and the first pictures of the scene showed the others, not who speaks)
      window.__begun = []; for (const [i, s] of all.entries()) { if (G.runner.ctx.stageId !== s) W.game.card.enterStage(s); if (all.length > 1 || c.conv) window.__begun.push([s, await begun(i === all.length - 1)]); }
      // (a stage may begin by setting him down elsewhere, params.start_at: the scene was then played there, without the people of its place)
      if (c.conv) { W.game.teleport(c.at, 1); G.step(0.05); }
      window.__at = () => { const d = G.runner.dialogue; return d.current ? { id: d.current, line: d.index ?? d.i ?? d.line, text: (G.hud.subBox.textContent || '').trim() } : G.sys.inDark || (c.conv && d.isQueuedOrPlaying(c.conv)) ? { id: null, text: '' } : null; }; }, [c, ch]);          // (dark, or the scene still waits its turn: that is not silence)
    for (const [s, ok] of await E(() => window.__begun)) if (!ok) { failed++; console.log(`FAIL stage ${s} did not begin within 120 s: its people are missing`); }
    if (c.look) {
      const t = await E(() => window.__preview.game._game.simT); for (const at of [6, 16, 30]) {
        for (const T0 = Date.now(); Date.now() - T0 < 120000;) { if (await E((x) => window.__preview.game._game.simT >= x, t + at)) break; await sleep(200); }
        await E((id) => { const G = window.__preview.game._game, n = G.npcByMission(id), h = G.state, p = G.heroF0(); if (n) { h.camYaw = h.yaw = Math.atan2(n.pos.x - p.x, n.pos.z - p.z); h.camPitch = -0.12; } }, c.look); await shot(`at_${String(at).padStart(2, '0')}_s`);
      }
      console.log('      on wheels or in the saddle: ' + (await E(() => [...window.__preview.game._game.npcs.values()].filter((x) => !x.gone && x.mountObj).map((x) => x.localId || x.npcId).join(', '))));
    }
    const play = () => E((id) => { const G = window.__preview.game._game, q = G.runner.dialogue; if (q.current && q.current !== id) G.bus.emit('SkipConversation', {}); if (!q.isQueuedOrPlaying(id)) window.__preview.game.card.play ? window.__preview.game.card.play(id) : G.runner.dialogue.play(G.runner.ctx.conversation(id), G.runner.ctx); }, c.conv); if (c.conv) await play();
    let was = '', lines = 0, again = !!c.conv; let t0 = Date.now(), quiet = Date.now();
    while (Date.now() - t0 < (lines ? 200000 : 400000) && lines < 14) {
      if (Date.now() - quiet > (lines ? 25000 : 60000)) { if (lines || !again) break; again = false; quiet = Date.now(); console.log(`      no line in 60 s, and nothing waits: ${c.conv} is started again; ` + await E(() => { const G = window.__preview.game._game, R = G.runner; return `the stage is ${R.phase}, he is ${Math.round(G.simT)} s into the game`; })); await play(); }
      const x = await E(() => window.__at()); if (!x || !x.text || x.text === was) { if (x) quiet = Date.now(); await sleep(250); if (x && x.text === was && lines) await E(() => { const G = window.__preview.game._game; G.runner.dialogue.nextLine(); }); continue; }
      was = x.text; quiet = Date.now(); await sleep(1500); lines++; console.log(`      line ${lines}: ${x.text.slice(0, 120)}`); await shot('line_' + String(lines).padStart(2, '0')); quiet = Date.now(); if (lines === 1) t0 = quiet;          // (a picture may take half a minute on a slow machine: that is not silence, and the time counts from the first line)
    }
    const who = await E(() => { const G = window.__preview.game._game, h = G.heroF0(); return [...G.npcs.values()].filter((x) => !x.gone && x.pos && Math.hypot(x.pos.x - h.x, x.pos.z - h.z) < 60).map((x) => `${x.localId || x.npcId || x.id} ${Math.round(Math.hypot(x.pos.x - h.x, x.pos.z - h.z))} m`); });
    const none = !lines && !(c.look && !c.conv); if (none) failed++; console.log(`${none ? 'FAIL' : 'PASS'} ${c.m}/${c.stage}, step ${c.step}: ${lines} lines; near: ${who.join(', ')}`); await sleep(1500); await shot('after');
    for (const [k, a] of [1.6, 3.14, 4.7].entries()) { await E((a) => { const s = window.__preview.game._game.state; s.camYaw += 1.57; void a; }, a); await sleep(500); await shot('round_' + (k + 1)); }
  } catch (e) { failed++; console.log(`FAIL ${c.m}: ${String(e).slice(0, 300)}`); }
  await ctx.close().catch(() => {});
}
await browser.close(); server.close?.(); console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
