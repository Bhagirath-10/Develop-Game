// The near horsemen and chariots of an army (src/game/army_riders.js) in the REAL page: he stands before a row of them by
// day and in the evening.  They are there, drawn by the near meshes, and the whole picture stays inside the phone's
// budget (450,000 triangles, 99 draws).  Pictures: out/near_riders/<hour>_<kind>.png, to be looked at.
// Then the same with the foes of a fight before him (NEAR_FOES, a stage with a defeat goal): fewer of the row are drawn near, and
// what the whole row would have cost stands beside it.
//   node test_near_riders.mjs        NEAR_FIGHT=<mission>/<stage>  NEAR_HOURS=10,17.6
import { createRequire } from 'node:module';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', 'near_riders'); fs.mkdirSync(OUT, { recursive: true });
const [M, ST] = (process.env.NEAR_FIGHT || 'ch15_karna_takes_the_field/yudhishthira_push').split('/'), HOURS = (process.env.NEAR_HOURS || '10,17.6').split(',').map(Number), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const check = (what, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d !== undefined ? ' ' + JSON.stringify(d) : ''}`); };
const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true })).newPage(); page.setDefaultTimeout(600000); const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
await page.goto(`http://127.0.0.1:${server.address().port}/?q=phone&mission=${M}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 900000, polling: 500 });
const E = (fn, a) => page.evaluate(fn, a);
await E(async ([m, st]) => { const G = window.__preview.game, g = G._game; for (let i = 0; i < 60 && !g.runner.ctx; i++) { await G.army().start(m); await new Promise((r) => setTimeout(r, 1000)); } const o = g.runner.ctx.def.stages.find((x) => x.id === st).objectives.find((x) => x.location); if (o) G.teleport(o.location); G.army().jump(st); g.sys.hpFloor = 1; }, [M, ST]);
for (let i = 0; i < 240; i++) { const s = await E(() => { const g = window.__preview.game._game; if (g.sys.talking || g.runner.dialogue.current) g.bus.emit('SkipConversation', {}); const t = g.army.testApi(); return { busy: !!(g.sys.talking || g.cine), in: !!t.riders.horse, why: t.riderNote.why }; }); if ((s.in && !s.busy) || s.why) break; await sleep(1000); }
const made = await E(() => { const t = window.__preview.game._game.army.testApi(); return { riders: t.riders, note: t.riderNote }; }); check('the horse and the men of the near row are made', !!made.riders.horse && !!made.riders.chariot, made);
for (const h of HOURS) for (const [kind, gap] of [['horse', 13], ['chariot', 14]]) {
  // he is set down before the nearest of them, a little to the side, and looks at him; not while the stage still cuts his road (the picture goes black
  // and he stands somewhere else after it: the first horse of all was looked for in that dark), and again when something took him from there
  let at, s; for (let k = 0; k < 4; k++) {
  for (let i = 0; i < 120 && await E(() => { const y = window.__preview.game._game.sys; return y.inDark || y.cuts.length > 0; }); i++) await sleep(1000);
  at = await E(([hour, kind, gap]) => { const P = window.__preview, g = P.game._game, a = g.army, m = a.meshes[kind], mt = P.hero._h.mount; if (mt.driving) mt.leaveChariot(); g.setHour(hour); if (!m) return 'none'; const F = m.instanceMatrix.array, A = m.geometry.attributes.aA.array, B = m.geometry.attributes.aB.array, me = g.heroF0(); let best = null;
    for (let i = 0; i < m.count; i++) { if (B[i * 4] > 0.5 || B[i * 4 + 2] > 0.5) continue; const o = a.sides[A[i * 4 + 1] > 0.5 ? 1 : 0].off, x = F[i * 16 + 12] + o.x, z = F[i * 16 + 14] + o.z, d = Math.hypot(x - me.x, z - me.z); if (!best || d < best.d) best = { d, x, z }; }
    if (!best) return 'nobody'; const q = me.clone(); q.x = best.x + gap * 0.5; q.z = best.z - gap * 0.87; const to = g.onGround(q); g.placeHero(to, Math.atan2(best.x - to.x, best.z - to.z)); window.__set = g.heroF0(); return Math.round(best.d); }, [h, kind, gap]);
  const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + 12); await sleep(2000);
  s = await E(() => { const P = window.__preview, q = P.quality(), g = P.game._game, t = g.army.testApi(); return { hour: +g.hour.toFixed(1), stage: g.runner.ctx && g.runner.ctx.stageId, state: t.state, near: Object.fromEntries(Object.entries(t.riders).map(([k, v]) => [k, v.now])), draws: q.calls, triangles: q.triangles, open: !g.sys.inDark, moved_m: window.__set ? Math.round(g.heroF0().setY(0).distanceTo(window.__set.clone().setY(0))) : null }; }); s.was_m = at; if (s.open && s.moved_m !== null && s.moved_m < 3) break; console.log(`  ${h} h, ${kind}: taken away or dark, once more ${JSON.stringify(s)}`); }
  await page.screenshot({ path: path.join(OUT, `${h}_${kind}.png`) });
  check(`${h} h, before a ${kind}: they are drawn near`, (s.near[kind] || 0) > 0 && Math.abs(s.hour - h) < 1.5 && s.open && s.moved_m < 3, s); check(`${h} h, before a ${kind}: inside the phone's budget`, s.draws <= 99 && s.triangles <= 450000, { draws: s.draws, triangles: s.triangles });
}
// the foes of a fight between him and the row: they are set there, 5 to 8 m before him, and the picture is counted with the whole row and as the game does it
{ const [m, st] = (process.env.NEAR_FOES || 'ch14_the_eighth_day_p/break_horse').split('/');
  await page.goto(`http://127.0.0.1:${server.address().port}/?q=phone&mission=${m}`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 900000, polling: 500 });
  await E(async ([m, st]) => { const G = window.__preview.game, g = G._game; for (let i = 0; i < 60 && !g.runner.ctx; i++) { await G.army().start(m); await new Promise((r) => setTimeout(r, 1000)); } const o = g.runner.ctx.def.stages.find((x) => x.id === st).objectives.find((x) => x.location); if (o) G.teleport(o.location); G.army().jump(st); g.sys.hpFloor = 1; }, [m, st]);
  for (let i = 0; i < 240; i++) { const s = await E(() => { const g = window.__preview.game._game; if (g.sys.talking || g.runner.dialogue.current) g.bus.emit('SkipConversation', {}); return { ok: !!g.army.testApi().riders.horse && !(g.sys.talking || g.cine || g.sys.inDark || g.sys.cuts.length) && g.sys.foes().filter((x) => x.loaded).length >= 3 }; }); if (s.ok) break; await sleep(1000); }
  const look = async (all) => { await E((all) => { const P = window.__preview, g = P.game._game, a = g.army, R = a.riders, mt = P.hero._h.mount; if (mt.driving) mt.leaveChariot(); if (!window.__thin) window.__thin = R.thin; R.thin = all ? function () { this.few = false; } : window.__thin; const m = a.meshes.horse, F = m.instanceMatrix.array, A = m.geometry.attributes.aA.array, B = m.geometry.attributes.aB.array, me = g.heroF0(); let best = null;
      for (let i = 0; i < m.count; i++) { if (B[i * 4] > 0.5 || B[i * 4 + 2] > 0.5) continue; const o = a.sides[A[i * 4 + 1] > 0.5 ? 1 : 0].off, x = F[i * 16 + 12] + o.x, z = F[i * 16 + 14] + o.z, d = Math.hypot(x - me.x, z - me.z); if (!best || d < best.d) best = { d, x, z }; }
      if (!best) return; const q = me.clone(); q.x = best.x + 6.5; q.z = best.z - 11.3; const to = g.onGround(q), yaw = Math.atan2(best.x - to.x, best.z - to.z); g.placeHero(to, yaw);
      g.sys.foes().forEach((x, i) => { const c = to.clone(), w = yaw + (i % 5 - 2) * 0.22, r = 5 + (i % 3) * 1.5; c.x += Math.sin(w) * r; c.z += Math.cos(w) * r; g.sys.moveThing(x, g.onGround(c)); }); }, all);
    const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + 10); await sleep(1500);
    return E(() => { const P = window.__preview, q = P.quality(), g = P.game._game, h = g.heroF0(), t = g.army.testApi(); return { near: Object.fromEntries(Object.entries(t.riders).map(([k, v]) => [k, v.now])), foes: g.sys.foes().filter((x) => x.loaded && Math.hypot(x.pos.x - h.x, x.pos.z - h.z) < 20).length, draws: q.calls, triangles: q.triangles }; }); };
  const all = await look(true); await page.screenshot({ path: path.join(OUT, 'fight_whole_row.png') }); const s = await look(false); await page.screenshot({ path: path.join(OUT, 'fight.png') }); s.whole_row = all;
  check(`${st}: the foes and the riders of the ranks stand before him, fewer of the ranks than without a fight`, s.foes >= 3 && all.foes >= 3 && all.near.horse > 6 && s.near.horse > 0 && s.near.horse <= 6 && s.near.chariot <= 2, s); check(`${st}: inside the phone's budget`, s.draws <= 99 && s.triangles <= 450000, { draws: s.draws, triangles: s.triangles }); }
check('no page errors', !errs.length, errs.slice(0, 3)); console.log(failed ? `FAILED ${failed}` : 'PASSED'); await browser.close(); server.close(); process.exit(failed ? 1 : 0);
