// A small figure of the ranks becomes a real man (army_men.js) or a real horseman or car (army_riders.js) when the hero comes near.  The player may see
// more of him then, but not another man: the same coat and turban in the side's colour, the same dhoti and skin, the same lance in the same hand and slant.
// In the REAL page: one of each kind through a long lens, the same instant drawn as the small figure and as the real one, day and evening, 844 x 390.
// Pictures: out/near_men/<hour>_<kind>_far.png and _near.png, to be looked at.  Counted: the mean colour of the points that change, and the triangles a man.
//   node test_near_men.mjs        NEAR_FIGHT=<mission>/<stage>  NEAR_HOURS=10,17.6  NEAR_KINDS=foot,horse,chariot
import { createRequire } from 'node:module';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', 'near_men'); fs.mkdirSync(OUT, { recursive: true });
const [M, ST] = (process.env.NEAR_FIGHT || 'ch15_karna_takes_the_field/yudhishthira_push').split('/'), HOURS = (process.env.NEAR_HOURS || '10,17.6').split(',').map(Number), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KINDS = (process.env.NEAR_KINDS || 'foot').split(',');
let failed = 0; const check = (what, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d !== undefined ? ' ' + JSON.stringify(d) : ''}`); };
const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })).newPage(); page.setDefaultTimeout(600000); const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
await page.goto(`http://127.0.0.1:${server.address().port}/?q=phone&mission=${M}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 900000, polling: 500 });
const E = (fn, a) => page.evaluate(fn, a);
await E(async ([m, st]) => { const G = window.__preview.game, g = G._game; for (let i = 0; i < 60 && !g.runner.ctx; i++) { await G.army().start(m); await new Promise((r) => setTimeout(r, 1000)); } const o = g.runner.ctx.def.stages.find((x) => x.id === st).objectives.find((x) => x.location); if (o) G.teleport(o.location); G.army().jump(st); g.sys.hpFloor = 1; }, [M, ST]);
for (let i = 0; i < 240; i++) { const s = await E(() => { const g = window.__preview.game._game; if (g.sys.talking || g.runner.dialogue.current) g.bus.emit('SkipConversation', {}); const t = g.army.testApi(), R = t.riders || {}; return { busy: !!(g.sys.talking || g.cine), in: (!!R.horse || !g.army.riders) && !!g.army.meshes.near, why: t.riderNote && t.riderNote.why }; }); if ((s.in && !s.busy) || s.why) break; await sleep(1000); }
const made = await E(() => { const a = window.__preview.game._game.army, t = (m) => { const g = m && m.geometry; return g ? Math.round((g.index ? g.index.count : g.attributes.position.count) / 3) : 0; }, near = a.riders ? a.riders.m : {}; return { body: a.men && a.men.body, look: a.men && a.men.look, foot: t(a.meshes.near), horse: t(near.horse), chariot: t(near.chariot), small_foot: t(a.meshes.foot) }; });
// (he has a face, arms and shins: on the phone a turban floated over a chest without a head, and he ended at his dhoti's hem.  Bare skin by its height, m2)
const limbs = await E(() => { const m = window.__preview.game._game.army.meshes.near; if (!m) return null; const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, P = g.attributes.position, C = g.attributes.color, L = g.attributes.aCloth, out = { face: 0, arms: 0, shins: 0, lowest: 9 };
  for (let i = 0; i < P.count; i += 3) { const [r, q, b] = [C.getX(i), C.getY(i), C.getZ(i)]; if (L.getX(i) > 0.5 || r < 0.1 || r > 0.34 || q > r * 0.75 || b > q) continue; const y = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3, x = Math.abs(P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 3; const [u, v] = [1, 2].map((n) => [P.getX(i + n) - P.getX(i), P.getY(i + n) - P.getY(i), P.getZ(i + n) - P.getZ(i)]), s = 0.5 * Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
    out.lowest = Math.min(out.lowest, P.getY(i), P.getY(i + 1), P.getY(i + 2)); if (y > 1.45 && x < 0.13) out.face += s; else if (y > 0.75 && y < 1.45 && x > 0.17) out.arms += s; else if (y < 0.33) out.shins += s; } for (const k of Object.keys(out)) out[k] = +out[k].toFixed(3); return out; });
check('the near foot soldier has a face, arms and shins (bare skin, m2), and his feet reach the ground (the lowest skin, m)', !!limbs && limbs.face > 0.03 && limbs.arms > 0.1 && limbs.shins > 0.04 && limbs.lowest < 0.05, limbs);
console.log(`INFO the bodies, triangles each: ${JSON.stringify(made)}`); check('the real men of the kinds looked at are made', KINDS.every((k) => made[k] > 0), made);
for (const h of HOURS) for (const [kind, fov] of [['foot', 13], ['horse', 16], ['chariot', 22]].filter(([k]) => KINDS.includes(k))) {
  let r = null; for (let k = 0; k < 4 && !r; k++) {
    for (let i = 0; i < 120 && await E(() => { const y = window.__preview.game._game.sys; return y.inDark || y.cuts.length > 0; }); i++) await sleep(1000);
    // he stands 12 m before the nearest living one of the kind
    await E(([hour, kind]) => { const P = window.__preview, g = P.game._game, a = g.army, m = a.meshes[kind], mt = P.hero._h.mount; if (mt.driving) mt.leaveChariot(); g.setHour(hour); if (!m) return; const F = m.instanceMatrix.array, A = m.geometry.attributes.aA.array, B = m.geometry.attributes.aB.array, me = g.heroF0(); let best = null;
      for (let i = 0; i < m.count; i++) { if (B[i * 4] > 0.5 || B[i * 4 + 2] > 0.5) continue; const o = a.sides[A[i * 4 + 1] > 0.5 ? 1 : 0].off, x = F[i * 16 + 12] + o.x, z = F[i * 16 + 14] + o.z, d = Math.hypot(x - me.x, z - me.z); if (!best || d < best.d) best = { d, x, z }; }
      if (best) { const q = me.clone(); q.x = best.x + 6; q.z = best.z - 10.4; const to = g.onGround(q); g.placeHero(to, Math.atan2(best.x - to.x, best.z - to.z)); } }, [h, kind]);
    const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + 12); await sleep(6000);
    r = await E(([kind, fov]) => { const P = window.__preview, g = P.game._game, a = g.army, T = P.three, C = T.crowd, cam = T.camera, V = cam.position.constructor, at = P.hero._h.hero.obj.position, R = a.riders; if (g.sys.inDark) return null;
      const far = a.meshes[kind], set = kind === 'foot' ? [...a.nearSet] : R && R.m[kind] ? R.m[kind].userData.set : []; if (!set.length) return null; const F = far.instanceMatrix.array, A = far.geometry.attributes.aA.array, B = far.geometry.attributes.aB.array, root = g.root.position, hero = g.heroF0();
      const of = (i) => { const o = a.sides[A[i * 4 + 1] > 0.5 ? 1 : 0].off; return new V(F[i * 16 + 12] + o.x, F[i * 16 + 13] + (o.y || 0), F[i * 16 + 14] + o.z); }, live = set.filter((i) => B[i * 4] < 0.5).map((i) => ({ i, p: of(i) })).sort((x, y) => x.p.distanceTo(hero) - y.p.distanceTo(hero)); if (!live.length) return null;
      const t = live[0].p.clone().add(root), dir = hero.clone().sub(live[0].p).setY(0).normalize().applyAxisAngle(new V(0, 1, 0), 0.5), keep = [cam.position.clone(), cam.quaternion.clone(), cam.fov], hid = P.hero._h.hero.obj, was = hid.visible; hid.visible = false;
      cam.position.copy(t).addScaledVector(dir, 13); cam.position.y = t.y + 2.2; cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(t.x, t.y + (kind === 'foot' ? 1.2 : 1.5), t.z); cam.updateMatrixWorld();
      const W = 844, H = 390, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d', { willReadFrequently: true });
      const take = () => { T.scene.updateMatrixWorld(true); T.look.render(0, at, 0); T.look.render(0, at, 0); x.drawImage(T.renderer.domElement, 0, 0, W, H); return { url: cv.toDataURL('image/png'), d: x.getImageData(0, 0, W, H).data }; };
      const near = take(); let small;
      if (kind === 'foot') { const cap = a.nearCap; a.nearCap = 0; a.nearDirty = true; a.pickNear(0.01); small = take(); a.nearCap = cap; a.nearDirty = true; a.pickNear(0.01); }
      else { const own = Object.hasOwn(R, 'load') ? R.load : null, room = R.room; R.load = function () { this.room = 0; }; R.tick(0, true); small = take(); if (own) R.load = own; else delete R.load; R.room = room; R.t = 0; }
      hid.visible = was; cam.position.copy(keep[0]); cam.quaternion.copy(keep[1]); cam.fov = keep[2]; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      const mean = [[0, 0, 0], [0, 0, 0]]; let n = 0; for (let i = 0; i < near.d.length; i += 4) { if (Math.abs(near.d[i] - small.d[i]) + Math.abs(near.d[i + 1] - small.d[i + 1]) + Math.abs(near.d[i + 2] - small.d[i + 2]) < 40) continue; n++; for (let k = 0; k < 3; k++) { mean[0][k] += small.d[i + k]; mean[1][k] += near.d[i + k]; } }
      return { near: near.url, small: small.url, n, mean: mean.map((m) => m.map((v) => Math.round(v / Math.max(1, n)))), shown: live.length }; }, [kind, fov]); if (!r) await sleep(2000); }
  if (!r) { check(`${h} h, ${kind}: one stands near him`, false); continue; }
  for (const k of ['near', 'small']) fs.writeFileSync(path.join(OUT, `${h}_${kind}_${k === 'small' ? 'far' : 'near'}.png`), Buffer.from(r[k].split(',')[1], 'base64'));
  check(`${h} h, ${kind}: near by he has the colours he had far off (mean of the points that change, far and near; at most 24 of 255 apart)`, r.n > 300 && r.mean[0].every((v, k) => Math.abs(v - r.mean[1][k]) <= 24), { points: r.n, far: r.mean[0], near: r.mean[1] });
}
// as he plays: he stands before the ranks, 10, 15 and 25 m from the nearest man.  Pictures: <hour>_before_<m>.png
for (const h of HOURS) for (const far of [10, 15, 25]) {
  await E(([hour, far]) => { const P = window.__preview, g = P.game._game, a = g.army, m = a.meshes.foot; g.setHour(hour); const F = m.instanceMatrix.array, A = m.geometry.attributes.aA.array, B = m.geometry.attributes.aB.array, me = g.heroF0(); let best = null;
    for (let i = 0; i < m.count; i++) { if (B[i * 4] > 0.5 || B[i * 4 + 2] > 0.5) continue; const o = a.sides[A[i * 4 + 1] > 0.5 ? 1 : 0].off, x = F[i * 16 + 12] + o.x, z = F[i * 16 + 14] + o.z, d = Math.hypot(x - me.x, z - me.z); if (!best || d < best.d) best = { d, x, z }; }
    if (!best) return; const k = far / Math.max(0.1, best.d), q = me.clone(); q.x = best.x + (me.x - best.x) * k; q.z = best.z + (me.z - best.z) * k; const to = g.onGround(q); g.placeHero(to, Math.atan2(best.x - to.x, best.z - to.z)); }, [h, far]);
  const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + 12); await sleep(5000); await page.screenshot({ path: path.join(OUT, `${h}_before_${far}.png`) });
  console.log(`INFO ${h} h, ${far} m before the ranks: ${JSON.stringify(await E(() => { const a = window.__preview.game._game.army, q = window.__preview.quality(); return { near_men: a.meshes.near ? a.meshes.near.count : 0, triangles: q.triangles, draws: q.calls }; }))}`);
}
check('no page errors', !errs.length, errs.slice(0, 3)); console.log(failed ? `FAILED ${failed}` : 'PASSED'); await browser.close(); server.close(); process.exit(failed ? 1 : 0);
