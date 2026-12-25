// The houses that are left out of a heavy scene because they stand behind others (src/render/town_hidden.js), in the REAL page: while the scenes run, in
// picture after picture, the same picture is made with the whole town in it, each house in its own colour, and nothing that is left out may be in it; so nothing
// is missing and nothing pops up, also while the camera glides.  How long the look at the start of a shot takes on the processor (goal: under 20 ms), and what it saves.
//   SCENES=<mission>:<stage>:<place to stand>:<scene>[;...] STEP=<the phone's step> node test_town_seen.mjs      pictures of each scene in a row: out/town_seen/      ('/' works like ';')
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'town_seen'); fs.mkdirSync(OUT, { recursive: true });
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const LIST = (process.env.SCENES || 'ch06_a_bride_comes_to_hastinapura:arrival:loc_hastinapura_palace_gate:c_arrival;ch18_the_caravan_from_dwaraka:the_departure:loc_hastinapura_west_gate:c_departure').split(/[;/]/).filter(Boolean).map((s) => { const [m, stage, at, conv] = s.split(':'); return { m, stage, at, conv }; }), STEP = process.env.STEP || '0', SECS = +(process.env.SECS || 150), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = LIST.length ? 0 : 1; const say = (what, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(d)}`); }, server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [n, c] of LIST.entries()) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }), page = await ctx.newPage(); page.setDefaultTimeout(240000); page.on('pageerror', (e) => { failed++; console.log('PAGE ERROR ' + String(e).slice(0, 200)); });
  const E = (f, a) => page.evaluate(f, a);
  try {
    const ch = JSON.parse(fs.readFileSync(path.join(HERE, '../game/missions', c.m + '.json'), 'utf8')).chapter;
    await page.goto(`http://127.0.0.1:${server.address().port}/?q=phone&step=${STEP}&mission=${c.m}`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && window.__preview.game && (window.__preview.ready || window.__preview.errors.length));
    await E(async ([c, ch]) => { const W = window.__preview, G = W.game._game; G.progress.chapter = ch; W.game.teleport(c.at, 1); if (G.world.land) await G.world.land.ready(G.f0ToKm(G.heroF0()), 30000).catch(() => {}); G.triggers.accept(c.m); G.step(0.05); W.game.teleport(c.at, 1); G.step(0.05); W.game.card.enterStage(c.stage);
      const T = W.three, H = T.townHidden, L = T.look, was = L.render, R = T.renderer, rows = window.__rows = []; let shot = null, at = null, k = 0, last = null;
      L.render = function (...a) {
        const v = was.apply(L, a); if (!G.cine) return v; const cam = T.camera, p = cam.position, moved = last ? p.distanceTo(last) : 0; last = p.clone(); if (H.stats.shots !== shot) { shot = H.stats.shots; at = p.clone(); k = 0; } k++;
        if (k > 6 && k % 4 && moved < 0.05) return v; const d = G.runner.dialogue, info = [R.info.render.calls, Math.round(R.info.render.triangles / 1000)], pic = k === 1 || k === 6 || k % 12 === 0 ? R.domElement.toDataURL('image/jpeg', 0.7) : null, m = H.missing(G.world, cam);
        if (rows.length < 400) rows.push({ shot, k, line: d.index ?? d.line ?? null, from: +p.distanceTo(at).toFixed(2), info, ...m, any: H.any, pic }); return v;
      }; }, [c, ch]);
    if (c.conv) await E((id) => { const G = window.__preview.game._game, q = G.runner.dialogue; if (q.current && q.current !== id) G.bus.emit('SkipConversation', {}); if (!q.isQueuedOrPlaying(id)) G.runner.dialogue.play(G.runner.ctx.conversation(id), G.runner.ctx); }, c.conv);
    for (const T0 = Date.now(); Date.now() - T0 < SECS * 1000;) { await sleep(2000); if (await E(() => !window.__preview.game._game.cine && window.__rows.length > 5)) break; }
    const rows = await E(() => window.__rows), S = await E(() => window.__preview.three.townHidden.stats), pics = rows.filter((r) => r.pic); pics.forEach((r, i) => fs.writeFileSync(path.join(OUT, `${n}_${c.stage}_${STEP}_${String(i).padStart(2, '0')}_shot${r.shot}_${r.k}.jpg`), Buffer.from(r.pic.split(',')[1], 'base64')));
    for (const s of new Set(rows.map((r) => r.shot))) { const L = rows.filter((r) => r.shot === s), a = L.filter((r) => r.any); console.log(`      shot ${s}: ${L.length} pictures looked at, the camera went ${Math.max(...L.map((r) => r.from))} m; first ${L[0].info.join(' / ')}${a.length ? `, with the houses behind left out (${a[0].hidden} pieces) ${a.at(-1).info.join(' / ')} in ${a.length} of them` : ''}; missing dots ${Math.max(...L.map((r) => r.dots))}`); }
    const ms = S.ms.slice().sort((a, b) => a - b), bad = rows.filter((r) => r.dots > 12);          // (a dozen dots of 329,000: a beam's edge between two dots of the smaller look)
    say(`${c.m}/${c.stage}, step ${STEP}: nothing that is left out is in the picture`, rows.length > 5 && !bad.length && !S.off, { pictures: rows.length, with_houses_left_out: rows.filter((r) => r.any).length, worst_dots: Math.max(0, ...rows.map((r) => r.dots)), bad: bad.slice(0, 6).map((r) => [r.shot, r.k, r.from, r.dots, r.pieces]), off: S.off });
    say(`${c.m}/${c.stage}, step ${STEP}: one look a shot at the most`, S.looks <= S.shots, { shots: S.shots, looks: S.looks, all_drawn_again_because_the_camera_went_on: S.left, ms_middle: Math.round((ms[ms.length >> 1] || 0) * 10) / 10, ms_worst: Math.round((ms.at(-1) || 0) * 10) / 10 });
  } catch (e) { failed++; console.log(`FAIL ${c.m}: ${String(e).slice(0, 300)}`); }
  await ctx.close().catch(() => {});
}
await browser.close(); server.close?.(); console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
