// The crown of a tree right beside the camera on the REAL page (src/render/sightcut.js leafCut; its numbers: test_sightcut.mjs):
// he stands on his chariot under the trees by the river steps, where he waits for Karna, then on foot; without the rule and with it;
// a tree farther away does not change; and a drive past trees, a row of pictures.
//   node preview/test_leaves.mjs        (after: npm run build)      Pictures: out/leaves/
import path from 'node:path'; import fs from 'node:fs'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out/leaves'); fs.mkdirSync(OUT, { recursive: true });
const s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let bad = 0; const check = (w, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${w} ${JSON.stringify(d ?? '')}`); };
const page = await (await b.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true })).newPage(); page.setDefaultTimeout(300000);
page.on('pageerror', (e) => { bad++; console.log('PAGE ERROR', String(e).slice(0, 300)); }); page.on('console', (m) => { if (/shader|WebGLProgram|GL_INVALID/i.test(m.text()) && m.type() === 'error') { bad++; console.log('PAGE ERROR', m.text().slice(0, 1200)); } });
await page.goto(`http://127.0.0.1:${s.address().port}/?q=phone&title=0&events=0&dynres=0`); await page.waitForFunction(() => window.__preview && window.__preview.ready && window.__preview.game && window.__preview.land, null, { polling: 500 });
const E = (f, a) => page.evaluate(f, a), frames = (n) => E(async (n) => { const P = window.__preview, f = P.frames; while (P.frames < f + n) await new Promise((r) => setTimeout(r, 20)); }, n), snap = async (n) => { const q = await page.screenshot({ path: path.join(OUT, n + '.png') }); return q.toString('base64'); };
// the part of two pictures that differs (outside the buttons: the middle, and the left and right thirds without their lower half)
const differs = (a, b) => E(async ([a, b]) => { const px = async (q) => { const i = new Image(); i.src = 'data:image/png;base64,' + q; await i.decode(); const c = document.createElement('canvas'); c.width = 800; c.height = 360; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, 800, 360).data; }; const A = await px(a), B = await px(b); let n = 0; for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 45) n++; return n / 288000; }, [a, b]);
await E(() => { const P = window.__preview, g = P.game._game; if (g.runner.busy && g.runner.abort) g.runner.abort('test'); g.sys.hurtHero = () => {}; const k = g.location('loc_hastina_steps'); P.teleportKm(k.x, k.y); }); await E(async () => { const P = window.__preview, k = P.game._game.location('loc_hastina_steps'); await P.land.ready(k.x, k.y); }); await frames(10);
await E(() => window.__preview.game.campaign().setHour(11));
// the crowns round him: where he would have to stand, and look, for one to be right at the lens
const trees = await E(() => { const P = window.__preview, g = P.game._game, w = g.world, o = g.state.pos, L = []; const seen = new Set();
  const add = (c, x, y, z) => { if (seen.has(c)) return; seen.add(c); const k = w.toWorldKm({ x, y, z }); if (Math.hypot(x - o.x, z - o.z) < 160) L.push({ X: k.x, Y: k.y, rh: c.rh, rv: c.rv, up: y - (w.heightAt({ x, y: 0, z, clone() { return this; } }, false) ?? 0) }); };
  for (const a of w.land.flora.crowns.values()) for (const c of a) add(c, c.x, c.y, c.z);
  for (const e of w.tiles.values()) if (e._mgrid) for (const a of e._mgrid.crowns.values()) for (const c of a) add(c, e.group.position.x + c.x, e.group.position.y + c.z, e.group.position.z - c.y);
  return L.filter((c) => c.rh > 2.2 && c.up > 3 && c.up < 9).slice(0, 60); });
console.log('trees near the steps', trees.length);
const cut = (on) => E((on) => window.__preview.leafCut(on), on);
const seat = (car) => E(async (car) => { const h = window.__preview.hero._h, m = h.mount; if (!car) { if (m.driving) m.leaveChariot(); window.__preview.game._game.sys.vehicle = null; return; } if (!m.chariot) await m.spawnChariot('test_leaves', 0); const c = m.chariot; c.state = 'waiting'; c.speed = 0; c.pos.copy(h.state.pos); if (!m.driving) m.board(true); }, car);
// under the trees on foot, at the trunk and looking up along the crown: how many are thinned, and pictures of the first three
await seat(false); { const L = []; for (const [i, t] of trees.slice(0, 8).entries()) for (const [pitch, yaw] of [[-0.2, 0.4], [0.35, 2.4]]) { const y = await E(([t, yaw, pitch]) => { const P = window.__preview, w = P.game._game.world, S = P.hero._h.state, c = w.toLocal(t.X, t.Y); S.pos.set(c.x - Math.sin(yaw) * 2, 0, c.z - Math.cos(yaw) * 2); S.pos.y = w.heightAt(S.pos, false) ?? 0; S.yaw = S.camYaw = yaw; S.camPitch = pitch; return S.pos.y; }, [t, yaw, pitch]); if (y < 1.2) continue; await cut(1); await frames(14); L.push(Math.max(...(await cut()).k)); if (i < 3) await snap(`under_${i}_${pitch > 0 ? 'up' : 'level'}`); }
  check('on foot under a tree: it keeps its leaves', L.length > 5 && L.every((k) => k === 0), L.map((k) => +k.toFixed(2))); }
// the lens beside the tree t: `side` (-1 left) m of the crown's half width off the line of sight, `on` m before the lens
const stand = (t, car, yaw, side, on) => E(([t, car, yaw, side, on]) => { const P = window.__preview, h = P.hero._h, m = h.mount, w = h.world, S = h.state, back = car ? 6.3 : 4.2, f = [Math.sin(yaw), Math.cos(yaw)], r = [-f[1], f[0]], c = w.toLocal(t.X, t.Y);
  const x = c.x - r[0] * side + f[0] * (back - on), z = c.z - r[1] * side + f[1] * (back - on); S.pos.set(x, 0, z); S.pos.y = w.heightAt(S.pos, false) ?? 0; S.yaw = S.camYaw = yaw; S.camPitch = -0.2; S.speed = 0; if (car) { m.chariot.pos.copy(S.pos); m.chariot.yaw = yaw; m.chariot.speed = 0; } return S.pos.y; }, [t, car, yaw, side, on]);
for (const car of [true, false]) {
  await seat(car); let best = null;          // the place where the crown takes most
  for (const t of trees.filter((t) => t.up - 1.25 * t.rv < (car ? 2.9 : 2.1)).slice(0, 12)) for (const side of [-1, 1]) { const y = await stand(t, car, t.X * 7919 % 6.28, side * (t.rh + 0.6), 2.5); if (y < 1.2) continue; await cut(1); await frames(6); const r = await cut(), k = Math.max(...r.k); if (k > (best ? best.k : 0.2)) best = { t, side, k }; if (k > 0.99) break; }
  if (!best) { check(`${car ? 'on the chariot' : 'on foot'}: a tree beside the lens is found`, !car, car ? '' : 'no crown hangs so low here: he sees them from below, and they stay (the numbers: test_sightcut.mjs)'); continue; }
  await stand(best.t, car, best.t.X * 7919 % 6.28, best.side * (best.t.rh + 0.6), 2.5); const n = car ? 'car' : 'foot';
  await cut(0); await frames(8); const was = await snap(`${n}_before`), again = await snap(`${n}_before`), still = await differs(was, again); await cut(1); await frames(16); const is = await snap(`${n}_after`), d = await differs(was, is), r = await cut();
  check(`${car ? 'on the chariot' : 'on foot'}: the crown beside the lens is out of the way`, d > 0.03 && d > still * 5 && Math.max(...r.k) > 0.5, { changed: +d.toFixed(3), still: +still.toFixed(3), k: r.k.map((x) => +x.toFixed(2)) });
  if (car) { const yaw = best.t.X * 7919 % 6.28; for (let i = 0; i < 10; i++) { await stand(best.t, true, yaw, best.side * (best.t.rh + 0.6), 14 - i * 2.2); await E(() => window.__preview.game.campaign().setHour(11)); await frames(10); await snap(`drive_${i}`); console.log(`     drive ${i}: ${(await cut()).k.map((x) => +x.toFixed(2))}`); } }
  // the same tree 14 m before the lens: nothing changes
  await stand(best.t, car, best.t.X * 7919 % 6.28, best.side * (best.t.rh + 0.6), 14); await cut(1); await frames(12); const q = await cut(); console.log(`     ${n}: the tree 14 m off: thinned ${q.k.map((x) => +x.toFixed(2))} (others may stand nearer)`);
}
await b.close(); s.close?.(); console.log(bad ? `${bad} FAILED` : 'PASSED'); process.exit(bad ? 1 : 0);
