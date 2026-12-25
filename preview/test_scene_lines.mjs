// A scene of a mission line by line as the player sees it: one picture for each spoken line, how many pieces and triangles it costs, and
// who stands near.  A line of a scene must have a speaker in the picture's neighbourhood; the look of it is for the eyes.
//   SCENES=<mission>:<stage>:<place to stand>[;...] node test_scene_lines.mjs      pictures in out/scene_lines/      ('/' works like ';')
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'scene_lines'); fs.mkdirSync(OUT, { recursive: true });
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const LIST = (process.env.SCENES || '').split(/[;/]/).filter(Boolean).map((s) => { const [m, stage, at] = s.split(':'); return { m, stage, at }; }), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = LIST.length ? 0 : 1; const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [n, c] of LIST.entries()) {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true }), page = await ctx.newPage(); page.setDefaultTimeout(240000); page.on('pageerror', (e) => { failed++; console.log('PAGE ERROR ' + String(e).slice(0, 200)); });
  const E = (f, a) => page.evaluate(f, a), shot = async (t) => { const f = await E(() => window.__preview.frames); await page.waitForFunction((x) => window.__preview.frames >= x, f + 5, { timeout: 120000 }); await page.screenshot({ path: path.join(OUT, `${n}_${c.stage}_${t}.jpg`), type: 'jpeg', quality: 80 }); const q = await E(() => { const q = window.__preview.quality(); return [q.calls, Math.round(q.triangles / 1000)]; }); console.log(`      ${t}: ${q[0]} pieces, ${q[1]},000 triangles`); return q; };
  try {
    const ch = JSON.parse(fs.readFileSync(path.join(HERE, '../game/missions', c.m + '.json'), 'utf8')).chapter;
    await page.goto(`http://127.0.0.1:${server.address().port}/?q=low&mission=${c.m}`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && window.__preview.game && (window.__preview.ready || window.__preview.errors.length));
    await E(async ([c, ch]) => { const W = window.__preview, G = W.game._game; G.progress.chapter = ch; W.game.teleport(c.at, 1); if (G.world.land) await G.world.land.ready(G.f0ToKm(G.heroF0()), 30000).catch(() => {}); G.triggers.accept(c.m); G.step(0.05); W.game.teleport(c.at, 1); G.step(0.05); W.game.card.enterStage(c.stage);
      window.__at = () => { const d = G.runner.dialogue; return d.current ? { id: d.current, line: d.index ?? d.i ?? d.line, text: (G.hud.subBox.textContent || '').trim() } : null; }; }, [c, ch]);
    let was = '', lines = 0; const t0 = Date.now(); let quiet = Date.now();
    while (Date.now() - t0 < 200000 && lines < 14 && Date.now() - quiet < 25000) {
      const x = await E(() => window.__at()); if (!x || !x.text || x.text === was) { if (x) quiet = Date.now(); await sleep(250); if (x && x.text === was && lines) await E(() => { const G = window.__preview.game._game; G.runner.dialogue.nextLine(); }); continue; }
      was = x.text; quiet = Date.now(); await sleep(1500); lines++; console.log(`      line ${lines}: ${x.text.slice(0, 120)}`); await shot('line_' + String(lines).padStart(2, '0'));
    }
    const who = await E(() => { const G = window.__preview.game._game, h = G.heroF0(); return [...G.npcs.values()].filter((x) => !x.gone && x.pos && Math.hypot(x.pos.x - h.x, x.pos.z - h.z) < 60).map((x) => `${x.localId || x.npcId || x.id} ${Math.round(Math.hypot(x.pos.x - h.x, x.pos.z - h.z))} m`); });
    if (!lines) failed++; console.log(`${lines ? 'PASS' : 'FAIL'} ${c.m}/${c.stage}: ${lines} lines; near: ${who.join(', ')}`); await sleep(1500); await shot('after');
    for (const [k, a] of [1.6, 3.14, 4.7].entries()) { await E((a) => { const s = window.__preview.game._game.state; s.camYaw += 1.57; void a; }, a); await sleep(500); await shot('round_' + (k + 1)); }
  } catch (e) { failed++; console.log(`FAIL ${c.m}: ${String(e).slice(0, 300)}`); }
  await ctx.close().catch(() => {});
}
await browser.close(); server.close?.(); console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
