import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(import.meta.dirname, 'out', 'storylines'); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await (await b.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true })).newPage(); page.setDefaultTimeout(400000); page.on('pageerror', (e) => console.log('PAGE ERROR', String(e)));
await page.goto(`http://127.0.0.1:${s.address().port}/?q=phone&encounters=0&dynres=0`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 500 });
for (const x of process.env.LINES.split(',')) { const [m, st, c, i] = x.split('/');
  const r = await page.evaluate(async ([m, st, c, i]) => { const P = window.__preview, G = P.game._game, R = G.runner, sleep = (ms) => new Promise((q) => setTimeout(q, ms)), wait = async (f, ms) => { const t0 = performance.now(); while (!f() && performance.now() - t0 < ms) await sleep(50); return !!f(); };
    if (G.campaign && !R.missions[m]) await G.campaign.load(m); if (R.ctx) { R.dialogue.stopAll(); R.quit(); } G.def = R.missions[m]; await P.ui; const L = G.def.giver && G.location(G.def.giver.location);
    const S = G.def.stages.find((q) => q.id === st), lo = (S.on_enter || []).map((a) => a.location).filter(Boolean)[0] || G.def.giver.location, at = G.location(lo); P.placeKm(at.x, at.y - 0.004, null, 0); await wait(() => !G.world.land || !G.world.land.busy, 3000); await sleep(4000);
    R.start(m); G.endCine(true); R.dialogue.stopAll(); if (G.heroes) { await sleep(1500); await wait(() => !G.heroes.flight, 40000); P.placeKm(at.x, at.y - 0.004, null, 0); await sleep(6000); } R.dialogue.stopAll(); R.enterStage(st); if (!(await wait(() => R.dialogue.cur && R.dialogue.cur.conv.id === c, 60000))) return { why: 'not said', cur: R.dialogue.cur && R.dialogue.cur.conv.id, stage: R.ctx && R.ctx.stageId };
    await wait(() => { if (R.dialogue.line < +i) { R.dialogue.nextLine(); return false; } return true; }, 30000); R.dialogue.lineLeft = 99; await sleep(3500);
    const w = G.cine && G.cine.who; return { line: R.dialogue.line, sub: G.hud.render && G.hud.render.sub && G.hud.render.sub.text, told: w && w.told && w.told.npcId, view: !!(w && w.view) }; }, [m, st, c, i]);
  console.log('PASS', x, JSON.stringify(r)); fs.writeFileSync(path.join(OUT, `${m}_${c}_${i}.png`), await page.screenshot());
}
await b.close(); process.exit(0);
