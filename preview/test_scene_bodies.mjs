// Who has his whole body in a scene of the story on the phone (src/render/crowd.js, the budget of a scene's picture), in the REAL page, picture after picture: nobody may change his body
// in the middle of a shot (after its 14th picture), but for one who begins to speak there or comes near; the picture stays under 99 pieces and 495,000 triangles.  A row of pictures
// through every shot, to be looked at: do the light bodies have the colours, the clothes and the height of the whole ones?
//   SCENES=<mission>:<stage>*<stage>:<place to stand>:<scene>[/...] STEP=<the phone's step> WHO=1 (what makes the heaviest picture of each shot) node test_scene_bodies.mjs      (the stages before the last are entered first: whoever they put down stands there too)      pictures: out/scene_bodies/
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'scene_bodies'); fs.mkdirSync(OUT, { recursive: true });
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const LIST = (process.env.SCENES || 'ch10_the_doorkeeper:the_door*the_brothers*the_usher*the_barred*the_question:loc_dice_board_sabha:c_question').split(/[;/]/).filter(Boolean).map((s) => { const [m, stage, at, conv] = s.split(':'); return { m, stages: stage.split(/[+*]/), at, conv }; }), STEP = process.env.STEP || '0', SECS = +(process.env.SECS || 240), ROW = [1, 3, 6, 14, 30, 60, 100], sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = LIST.length ? 0 : 1; const say = (what, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(d)}`); }, server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [n, c] of LIST.entries()) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }), page = await ctx.newPage(), E = (f, a) => page.evaluate(f, a), name = `${c.m}/${c.stages.at(-1)}, step ${STEP}`; page.setDefaultTimeout(240000); page.on('pageerror', (e) => { failed++; console.log('PAGE ERROR ' + String(e).slice(0, 200)); });
  try {
    const ch = JSON.parse(fs.readFileSync(path.join(HERE, '../game/missions', c.m + '.json'), 'utf8')).chapter;
    await page.goto(`http://127.0.0.1:${server.address().port}/?q=phone&step=${STEP}&mission=${c.m}`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && window.__preview.game && (window.__preview.ready || window.__preview.errors.length));
    await E(async ([c, ch, ROW, WHO]) => { const W = window.__preview, G = W.game._game; G.progress.chapter = ch; W.game.teleport(c.at, 1); if (G.world.land) await G.world.land.ready(G.f0ToKm(G.heroF0()), 30000).catch(() => {}); G.triggers.accept(c.m); G.step(0.05); W.game.teleport(c.at, 1); G.step(0.05);
      for (const s of c.stages) { W.game.card.enterStage(s); if (s !== c.stages.at(-1)) for (let i = 0; i < 20; i++) G.step(0.05); }
      const T = W.three, L = T.look, was = L.render, R = T.renderer, rows = window.__rows = []; let shot = 0, k = 0, last = null, dir = null, n = new Map();
      // (what makes the picture: pieces and triangles by person, thing or kind; SUN: in the sun's map)
      if (WHO) { const old = R.renderBufferDirect, own = (p) => { for (const x of G.npcs.values()) if (x.obj === p) return x.localId || x.id; return p === G.c.hero.obj ? 'HERO' : null; };
        R.renderBufferDirect = function (cam, sc, geo, mat, o, grp) { const b = this.info.render, t0 = b.triangles, c0 = b.calls; old.call(this, cam, sc, geo, mat, o, grp); let w = null, path = []; for (let p = o; p && !w; p = p.parent) { w = own(p); if (p.name) path.push(p.name); } const q = (cam && cam.isPerspectiveCamera ? '' : 'SUN ') + (w || path.slice(-3)[0] || o.type), e = n.get(q) || [0, 0]; e[0] += b.calls - c0; e[1] += b.triangles - t0; n.set(q, e); }; }
      L.render = function (...a) {
        n.clear(); const v = was.apply(L, a); if (!G.cine) { last = null; return v; } const cam = T.camera, d = cam.getWorldDirection(cam.position.clone()); if (!last || cam.position.distanceTo(last) > 0.6 || dir.dot(d) < 0.94) { shot++; k = 0; } k++; last = cam.position.clone(); dir = d;
        const line = G.acting && G.acting.line, who = {}, all = [['HERO', G.c.hero], ...[...G.npcs.values()].map((p) => [p.localId || p.id, p])];
        for (const [id, p] of all) { const rig = p && p.rig, obj = p && p.obj; if (rig && rig.far && rig.root.visible && obj && obj.visible && !rig.lens) { const w = rig.root.getWorldPosition(d.clone()), m = w.distanceTo(cam.position), q = w.clone().setY(w.y + 1).project(cam); if (m < 14 && q.z < 1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1.2) who[id] = [rig.detailOn !== false ? 1 : 0, +m.toFixed(1)]; } }
        const pic = ROW.includes(k) ? R.domElement.toDataURL('image/jpeg', 0.8) : null; if (rows.length < 3000) rows.push({ shot, k, who, says: line ? (line.hero ? 'HERO' : line.n ? line.n.localId || line.n.id : null) : null, info: [R.info.render.calls, Math.round(R.info.render.triangles / 1000)], pic, heavy: T.crowd.heavy, houses: T.townHidden.any, made: WHO && (k < 9 || k % 10 < 2) ? [...n].sort((x, y) => y[1][0] - x[1][0]).map(([q, [e, t]]) => `${q} ${e}/${Math.round(t / 1000)}`).join(' · ') : null }); return v;
      }; }, [c, ch, ROW, !!process.env.WHO]);
    if (c.conv) await E((id) => { const G = window.__preview.game._game, q = G.runner.dialogue; if (q.current && q.current !== id) G.bus.emit('SkipConversation', {}); if (!q.isQueuedOrPlaying(id)) G.runner.dialogue.play(G.runner.ctx.conversation(id), G.runner.ctx); }, c.conv);
    for (const T0 = Date.now(); Date.now() - T0 < SECS * 1000;) { await sleep(2000); if (await E(() => !window.__preview.game._game.cine && window.__rows.length > 30)) break; }
    const rows = await E(() => window.__rows), changed = [], over = []; rows.filter((r) => r.pic).forEach((r) => fs.writeFileSync(path.join(OUT, `${n}_${c.stages.at(-1)}_${STEP}_shot${String(r.shot).padStart(2, '0')}_${String(r.k).padStart(3, '0')}.jpg`), Buffer.from(r.pic.split(',')[1], 'base64')));
    for (const s of new Set(rows.map((r) => r.shot))) {
      const L = rows.filter((r) => r.shot === s), end = L.at(-1), worst = [0, 1].map((i) => Math.max(...L.filter((r) => r.k > 4).map((r) => r.info[i]), 0)); if (worst[0] > 99 || worst[1] > 495) over.push([s, ...worst]);
      for (let i = 1; i < L.length; i++) for (const [id, [w, m]] of Object.entries(L[i].who)) { const b = L[i - 1].who[id]; if (b && b[0] !== w && L[i].k > 14 && !(w && (L[i].says === id || m < 3))) changed.push(`shot ${s} picture ${L[i].k}: ${id} ${w ? 'whole' : 'light'} at ${m} m`); }
      console.log(`      shot ${s}: ${L.length} pictures; ${L.length > 4 ? `worst after the 4th ${worst.join(' / ')},000; ` : ''}speaks ${[...new Set(L.map((r) => r.says).filter(Boolean))].join(', ') || '-'}; ${Object.entries(end.who).sort((a, b) => a[1][1] - b[1][1]).map(([id, [w, m]]) => `${id} ${m} m ${w ? 'WHOLE' : 'light'}`).join(', ')}`);
      console.log(`        picture by picture: ${L.slice(0, 14).map((r) => r.info.join('/')).join('  ')}`); if (process.env.WHO) { const w = L.filter((r) => r.made && r.k > 4).sort((a, b) => b.info[0] - a.info[0])[0] || L.filter((r) => r.made).at(-1); if (w) console.log(`        who makes picture ${w.k} (${w.info.join('/')}${w.heavy ? ', heavy' : ''}${w.houses ? ', houses out' : ''}): ${w.made}`); }
    }
    say(`${name}: the scene was seen, with people in it`, rows.length > 30 && rows.some((r) => Object.keys(r.who).length > 2), { pictures: rows.length, shots: rows.at(-1)?.shot });
    say(`${name}: nobody changes his body in the middle of a shot`, !changed.length, changed.slice(0, 12));
    say(`${name}: never over 99 pieces and 495,000 triangles after the first four pictures of a shot`, !over.length, over.slice(0, 12));
  } catch (e) { failed++; console.log(`FAIL ${c.m}: ${String(e).slice(0, 300)}`); }
  await ctx.close().catch(() => {});
}
await browser.close(); server.close?.(); console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
