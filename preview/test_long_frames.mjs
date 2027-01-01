// No big work in one frame.  The real page as a phone of 2 GB shows it; the pictures are not painted (long_frames.mjs NO_PAINT), so what is counted is the page's own work, in time of the
// PROCESSOR (other programs on the test machine do not count).  A small phone is taken to be 6 times slower than the test machine, a middling one 4 times.
//   still    he stands: the far land is not cut anew (it was, in every picture: half of all the work), and a frame costs at most FRAME ms
//   places   he rides up to a place (a market, a camp): it is set up in pieces, not in one frame
//   body     a second person of the same model does not have his height measured again
//   parts    the first town, a market street, a ride, the map and the menus, a scene, a fight and a battle: how many tasks were over 100 ms on a middling phone (LIMIT), and the longest
// (slice=2: a phone loads 8 ms at a time between two pictures, which is 2 ms of this machine; without it the page saw that it has no graphics chip and loaded 60 ms at a time)
//   smooth   a phone on Auto that stays slow: "Smooth play" comes on, once, with one line, and it is the lightest step there is
// (the phone's own page, with its models: phone_page.mjs)
// Fails on the page of 30 December 2026 (f50b426d): 10.4 ms a frame standing still, the far land cut in every one, 85 tasks over 100 ms in the market street.
// A part that is over its limit (or every one with WHY=1) is done once more with the profile on, and the log says which work it was: the times are those of the clock, so only the order of the names counts.
//   node test_long_frames.mjs    ONLY=still,places,body,parts,smooth    PARTS=first_town,market    WHY=1    SITE_DIR=<page>
import { phonePage } from './phone_page.mjs'; await phonePage(); const { open, ride, sleep } = await import('./measure_smooth.mjs'), { watch, NO_PAINT } = await import('./long_frames.mjs');
const ONLY = (process.env.ONLY || 'still,places,body,parts,smooth').split(','), FRAME = +(process.env.FRAME || 7);
// tasks over 100 ms on a phone 4 times slower, and the longest one (ms of this machine)
const PARTS = (process.env.PARTS || '').split(',').filter(Boolean);
const PACE = 7.4;          // (ms: the usual test machine's time for the sum of pace(); GitHub's machines differ by half and more, so every time is brought to this one)
const LIMIT = { first_town: [16, 90], market: [22, 95], ride: [15, 80], map: [4, 100], menus: [3, 60], scene: [12, 90], fight: [14, 80], battle: [16, 130] };
let bad = 0; const check = (what, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d === undefined ? '' : ' ' + JSON.stringify(d)}`); };
const start = async (o = {}) => { const x = await open({ step: '', ram: 2, demand: false, mem: false, init: NO_PAINT, ...o, query: '&title=1&stream=1&slice=2' + (o.query || '') }); await x.page.waitForFunction(() => window.__preview.perf.marks.all, null, { polling: 500 }); await x.page.touchscreen.tap(400, 180); await x.E(() => { window.__preview.three.renderer.debug.checkShaderErrors = false; window.__preview.ui.skipToPlay(); }); await sleep(12000); return x; };          // (shaders are read back for faults only in a test, never on a phone: main.js)
if (ONLY.some((k) => k !== 'smooth')) {
  const x = await start(), { page, cdp, E } = x, go = (p) => E((q) => window.__preview.game.teleport(q), p);
  try {
    if (ONLY.includes('still')) {
      const n = await E(async () => { const P = window.__preview, T = P.game._game.world.land.terrain, f = T.cutFar; let n = 0; T.cutFar = function (...a) { n++; return f.apply(this, a); }; const f0 = P.three.renderer.info.render.frame; await new Promise((ok) => setTimeout(ok, 6000)); T.cutFar = f; return { cuts: n, frames: P.three.renderer.info.render.frame - f0 }; });
      check('he stands still: the far land is left as it is', n.cuts <= 2 && n.frames > 20, n); const w = await watch(cdp, E, () => sleep(8000), x); check(`he stands still: a frame costs ${w.cpu} ms of the processor, at most ${FRAME}`, w.cpu <= FRAME, w);
    }
    if (ONLY.includes('places')) {
      // (the hundred metres before a place and up to it, as he rides; a jump sets it up at once: he stands in it)
      const r = await E(async () => { const P = window.__preview, g = P.game._game, S = g.places, t = S.tick, seen = { at_once: 0, in_pieces: 0, pieces: 0 }; S.tick = function (...a) { const was = new Set(S.live.values()), had = this.job, r = t.apply(this, a); if (had) seen.pieces++; for (const L of S.live.values()) if (!was.has(L)) seen[had ? 'in_pieces' : 'at_once']++; return r; };
        const ids = S.list.map((l) => l.id).filter((id) => { const p = g.rawLocation(id, 0); return p && g.world.land; }).slice(0, 40), rode = []; for (const id of ids) { if (rode.length >= 3) break; const L = S.list.find((l) => l.id === id), p = g.rawLocation(id, 0); P.placeKm(p.x + 0.6, p.y); await new Promise((ok) => setTimeout(ok, 6000)); if (S.live.has(id)) continue; seen.at_once = 0; for (let d = 600; d > 0; d -= 12) { P.placeKm(p.x + d / 1000, p.y); await new Promise((ok) => setTimeout(ok, 120)); } for (let i = 0; i < 16 && !S.live.has(id); i++) await new Promise((ok) => setTimeout(ok, 500)); rode.push([L.set, S.live.has(id), seen.at_once, seen.in_pieces]); } S.tick = t; return { rode, ...seen }; });
      check('he rides up to three places: each is set up in pieces, none at once', r.rode.length === 3 && r.in_pieces >= 3 && r.rode.every((q) => !q[2]) && r.pieces >= r.in_pieces * 2, r);
    }
    if (ONLY.includes('body')) {
      const r = await E(async () => { const P = window.__preview, g = P.game._game, c = g.manifest.characters, one = c.find((x) => x.glb && x.id !== P.hero), T = P.three.THREE || null; let n = 0; const rigs = []; const mesh = (o) => { let m = null; o.traverse((q) => { if (!m && q.isSkinnedMesh) m = q; }); return m; };
        const proto = Object.getPrototypeOf(mesh(P.three.scene)), f = proto.computeBoundingBox; proto.computeBoundingBox = function (...a) { n++; return f.apply(this, a); }; const load = g.c.loadCharacter; rigs.push(await load(g.c.base + one.glb, one.colours)); n = 0; rigs.push(await load(g.c.base + one.glb, one.colours)); proto.computeBoundingBox = f;
        // the ball round him, for what is in the picture: known from the first one, and he is inside it also when he lies
        let asked = 0; const ball = proto.computeBoundingSphere; proto.computeBoundingSphere = function (...a) { asked++; return ball.apply(this, a); }; const out = []; for (const [i, q] of rigs.entries()) { const m = mesh(q.root); if (i) { const hips = m.skeleton.bones.find((b) => /hips/i.test(b.name)); if (hips) hips.rotation.x -= Math.PI / 2; } q.root.updateMatrixWorld(true); m.boundingSphere = null; if (i) asked = 0; m.computeBoundingSphere(); const has = m.boundingSphere.clone(), n = asked; ball.call(m); const real = m.boundingSphere.clone(); m.boundingSphere = has; out.push([n, +(real.center.distanceTo(has.center) + real.radius - has.radius).toFixed(3)]); } proto.computeBoundingSphere = ball;
        return { ball: out, n, h: rigs.map((q) => +q.height.toFixed(3)), foot: rigs.map((q) => +q.footY.toFixed(3)) }; });
      check('a second person of the same model: his height is not measured again, and is the same', !!r && r.n === 0 && r.h[0] === r.h[1] && r.foot[0] === r.foot[1], r);
      check('the ball round him is not measured again either, and he is inside it when he lies', !!r && r.ball[1][0] === 0 && r.ball.every((q) => q[1] <= 0.05), r && r.ball);
    }
    if (ONLY.includes('parts')) {
      // (how fast this machine is just now: the same small sum, the best of twelve; the machines of GitHub differ by half and more)
      const pace = () => E(() => { let best = 1e9, k = 0; const A = new Float64Array(20000); for (let n = 0; n < 12; n++) { const t = performance.now(); for (let q = 0; q < 200; q++) for (let i = 0; i < 20000; i++) { A[i] = Math.sqrt(A[(i * 7) % 20000] + i) * 1.0001; k += A[i]; } best = Math.min(best, performance.now() - t); } window.__k = k; return +best.toFixed(2); });
      const part = async (k, fn, before = null) => { if (PARTS.length && !PARTS.includes(k)) return; let w; const p0 = await pace(); if (before) await before(); try { w = await watch(cdp, E, fn, x); } catch (e) { check(k, false, String(e).slice(0, 200)); return; } const [n, ms] = LIMIT[k]; w.pace = [p0, await pace()]; const f = PACE / ((w.pace[0] + w.pace[1]) / 2), long = w.list.filter((t) => t * f * 4 > 100).length, worst = +((w.list[0] || 0) * f).toFixed(1); w.list = w.list.slice(0, 40); check(`${k}: ${long} tasks over 100 ms on a middling phone (at most ${n}), the longest ${worst} ms on the usual test machine (at most ${ms})`, long <= n && worst <= ms, w);
        if (process.env.WHY || long > n || worst > ms) try { if (before) await before(); const y = await watch(cdp, E, fn); console.log(`WHY ${k}: ${y.over50} tasks over 50 ms, ${y.over100} over 100\n  by ${y.by.join(' | ')}\n  leaf ${y.leaf.join(' | ')}`); for (const t of y.tasks) console.log(`  ${t.at} ms: ${t.ms} (own ${t.js}) ${JSON.stringify(t.what).slice(0, 700)}`); } catch (e) { console.log('WHY ' + k + ': ' + String(e).slice(0, 200)); } finally { await sleep(9000); } };          // (what the second try has begun is done before the next part)
      const run = async (s) => { await page.keyboard.down('KeyW'); await page.keyboard.down('ShiftLeft'); await sleep(s * 1000); await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft'); };
      const stage = (m, st, place) => E(async ([m, st, place]) => { const P = window.__preview, G = P.game, g = G._game; if (g.runner.busy) g.runner.quit(); const c = G.campaign(); await c.jumpToMission(m); await c.start(m); for (let i = 0; i < 40 && !(g.runner.ctx && g.runner.ctx.def.id === m); i++) { await new Promise((r) => setTimeout(r, 500)); if (i % 8 === 7) g.runner.start(m); } if (!g.runner.ctx) throw new Error('not started: ' + m); G.teleport(place); if (st) G.army().jump(st); G.teleport(place); g.sys.hpFloor = 60; }, [m, st, place]);
      // (a town is let go when he is far from it for half a minute, main.js: before, it was chance whether it had to come in again, 3 tasks or 30)
      const away = async () => { const home = () => E(() => { const P = window.__preview, k = P.game._game.rawLocation('loc_hastinapura_west_gate', 0); return !!P.game._game.world.tileAt(k.x, k.y); }); await go('loc_hastinapura_west_gate'); await sleep(3000); const had = await home(); await go('loc_kurukshetra_middle'); let n = 0; while (await home() && n++ < 120) await sleep(1000); await sleep(5000); check('the town is let go before he comes back', had && !(await home()), { had, seconds: n }); };
      await part('first_town', async () => { await go('loc_hastinapura_west_gate'); await sleep(9000); }, away);
      await part('market', async () => { await go('loc_hastina_royal_road'); await run(12); });
      await part('ride', () => E(ride, [['loc_hastinapura_west_gate', 'loc_hastina_royal_road', 'loc_hastinapura_palace_gate'], 7, 500]));
      await part('map', async () => { await E(() => window.__preview.ui.pause('map')); await sleep(5000); await E(() => window.__preview.ui.resume()); await sleep(1500); });
      await part('menus', async () => { for (const k of ['journal', 'settings']) { await E((q) => window.__preview.ui.pause(q), k); await sleep(1500); await E(() => window.__preview.ui.resume()); await sleep(600); } });
      await part('scene', async () => { await stage('ch06_a_bride_comes_to_hastinapura', 'arrival', 'loc_vidura_house'); await sleep(14000); });
      await part('fight', async () => { await stage('ch10_the_road_to_exile', 'the_riot', 'loc_hastinapura_west_gate'); await sleep(16000); });
      // (BATTLE=<mission>/<stage>/<place>,... other battles, each against the same limit)
      for (const b of (process.env.BATTLE || 'ch14_the_eighth_day_p/break_horse/loc_gandhara_horse_k').split(',').map((q) => q.split('/'))) await part('battle', async () => { await stage(...b); await sleep(16000); });
    }
    check('no errors on the page', x.errs.length === 0, x.errs.slice(0, 3));
  } finally { await x.close(); }
}
// a phone on Auto that stays slow, 4 GB, from the middle step: the game's own work is made as slow as such a phone's
if (ONLY.includes('smooth')) {
  const x = await start({ ram: 4, q: '', ua: 'Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36' }), { E } = x;
  try {
    const q = () => E(() => { const P = window.__preview, Q = P.quality(); return { mode: Q.mode, step: Q.step, cap: Q.cap, log: Q.log.slice(-3), said: window.__said }; });
    await E(() => { const P = window.__preview, L = P.three.look, r = L.render, h = P.game._game.hud, t = h.toast; window.__said = []; h.toast = function (m, ...a) { window.__said.push(String(m)); return t.call(this, m, ...a); }; P.ui.setSetting('quality', 'auto'); L.render = function (...a) { const e = performance.now() + 75; while (performance.now() < e) { /* a slow phone */ } return r.apply(this, a); }; });
    const a = await q(); let b = a; await sleep(12000); const early = await q(); check('a slow moment is not enough', early.mode === 'auto', early); for (let i = 0; i < 90 && b.mode === 'auto'; i++) { await sleep(1000); b = await q(); } await sleep(1500); b = await q(); check('a phone that stays slow on Auto: Smooth play comes on, the lightest step, 30 frames a second at most', a.mode === 'auto' && b.mode === 'balanced' && b.step === 2 && b.cap === 30, [a, b]);
    check('it is said in one short line, once', b.said.filter((s) => /Smooth play/.test(s)).length === 1, b.said); await sleep(25000); const c = await q(); check('and it stays so', c.mode === 'balanced' && c.step === 2 && c.said.filter((s) => /Smooth play/.test(s)).length === 1, c);
  } finally { await x.close(); }
}
console.log(bad ? `${bad} FAILED` : 'ALL PASSED'); process.exit(bad ? 1 : 0);
