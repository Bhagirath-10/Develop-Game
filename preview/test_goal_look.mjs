// What a player sees at the start of every goal: the missions are played by the test robot (autopilot.js) on a phone's screen
// (800 x 360, touch) and a picture is taken each time a new goal comes on the screen, with the words of the screen and the five
// questions they must answer (which mission, what, where, how, how far) in report.json.
//   cd preview && npm run build && MISSIONS=ch01_school_of_arms,ch02_race_for_anga node test_goal_look.mjs
// Env: MISSIONS (ids), LOOK_LANG=hi, LOOK_MAX (goals per mission, default 14), LOOK_OUT (default out/goal_look), LOOK_LIMIT_S (300).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url);
let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.resolve(HERE, process.env.LOOK_OUT || 'out/goal_look');
fs.mkdirSync(OUT, { recursive: true });
const IDS = (process.env.MISSIONS || 'ch01_school_of_arms,ch01_ekalavya,ch01_teacher_in_the_river').split(',').filter(Boolean);
const MAX = Number(process.env.LOOK_MAX || 14), LIMIT = Number(process.env.LOOK_LIMIT_S || 300) * 1000, HI = process.env.LOOK_LANG === 'hi';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = await serve(Number(process.env.PORT || 0)), port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ua = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36';
const report = {}; let bad = 0;
for (const id of IDS) {
  const R = report[id] = { goals: [], errors: [] };
  const ctx = await browser.newContext({ viewport: { width: 800, height: 360 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: ua });
  const page = await ctx.newPage(); page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => R.errors.push(String(e)));
  const E = (f, a) => page.evaluate(f, a);
  try {
    await page.goto(`http://127.0.0.1:${port}/?q=phone&mission=${id}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length) && window.__preview.game && window.__preview.game.autopilot, null, { timeout: 400000 });
    await E((hi) => {
      const P = window.__preview, g = P.game._game, a = P.game.autopilot({ simPerFrame: 1 }); if (hi) { P.ui.profiles.setSetting('language', 'hi'); g.hud.setLang('hi'); }
      const set = g.hud.setObjective.bind(g.hud); window.__goals = [];
      g.hud.setObjective = (t, i, l) => { set(t, i, l); if (t && i && g.runner.ctx && !/watch_|choose/.test(((g.runner.ctx.stage.objectives || []).find((o) => o.id === i) || {}).type || '')) { window.__goals.push(i); window.__stop = true; } };
      // (held between two steps, before the robot acts on the new goal; ten seconds of game time at most)
      const ap = g.autopilot, act = ap.decide.bind(ap); let since = null; const held = new Set();
      const fresh = () => g.runner.state === 'stage' && g.runner.tracker.active.some((x) => x.state === 'active' && !x.def.optional && !/watch_|choose/.test(x.def.type) && !held.has(g.runner.ctx.def.id + x.def.id));
      ap.decide = (dt) => { const on = window.__stop || fresh(); if (!on) { since = null; return act(dt); } since ??= ap.simT; if (window.__stop && !g.cine && !(g.runner.dialogue.cur && g.runner.dialogue.cur.conv && g.runner.dialogue.cur.conv.kind === 'cutscene') && g.hud.render.objective) { window.__stop = false; for (const x of g.runner.tracker.active) held.add(g.runner.ctx.def.id + x.def.id); a.pause(true); ap.stillAt = performance.now(); return; } if (ap.simT - since > 10) { for (const x of g.runner.tracker.active) held.add(g.runner.ctx.def.id + x.def.id); act(dt); } };
    }, HI);
    const end = Date.now() + LIMIT; let n = 0;
    for (;;) {
      await sleep(400);
      const st = await E(() => { const a = window.__preview.game._game.autopilot; return { paused: a.paused, status: a.status, still: a.paused ? performance.now() - a.stillAt : 0 }; });
      if (st.paused) {
        await E(() => { window.__preview.game._game.autopilot.renderLeft = 6; }); const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f + 5, f0);
        const s = await E(() => {
          const g = window.__preview.game._game, r = g.runner, o = r.tracker.active.find((x) => x.def.id === g.hud.objId) || r.tracker.active.find((x) => x.state === 'active'), q = (s) => [...document.querySelectorAll(s)].filter((e) => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && e.textContent.trim()).map((e) => e.textContent.replace(/\s+/g, ' ').trim());
          return { tell: window.__preview.goal && window.__preview.goal.tell(), stage: r.ctx && r.ctx.stageId, id: o && o.def.id, type: o && o.def.type, goal: g.hud.render.objective, seen: q('.g-objective, .g-hint.on, .g-card.on, .g-warning.on, .g-toastline, .g-feedline, .g-teaser.on, #goal-card.on, .gg-how.on, .gg-done.on, .gg-pin.on, .hc-btn.on, .g-tbtn') };
        });
        n++; const f = `${id}_${String(n).padStart(2, '0')}_${s.id}.png`; await page.screenshot({ path: path.join(OUT, f), timeout: 240000 }); R.goals.push({ ...s, file: f }); if (await E(() => { const G = window.__preview.goal; if (!G || !G.state().card) return false; G.close(); return true; })) { const f1 = await E(() => window.__preview.frames); await E(() => { window.__preview.game._game.autopilot.renderLeft = 6; }); await page.waitForFunction((f) => window.__preview.frames >= f + 5, f1); await page.screenshot({ path: path.join(OUT, f.replace('.png', '_b.png')), timeout: 240000 }); } console.log(`${id} ${n} ${s.id} [${s.type}] ${s.goal} | ${s.seen.join(' / ').slice(0, 200)}`);
        if (n >= MAX) break; await E(() => window.__preview.game.autopilot().pause(false)); continue;
      }
      if (['passed', 'failed', 'softlock'].includes(st.status) || Date.now() > end) { console.log(`${id}: ${st.status}, ${n} goals`); break; }
    }
  } catch (e) { bad++; R.errors.push(String(e).slice(0, 300)); }
  if (R.errors.length) { bad++; console.log(`FAIL ${id}: ${R.errors.slice(0, 3).join(' | ')}`); }
  await ctx.close(); fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
}
await browser.close(); server.close(); console.log(bad ? 'goal_look: FAILED' : 'goal_look: all played'); process.exit(bad ? 1 : 0);
