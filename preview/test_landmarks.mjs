// The great landmarks are seen from far (src/render/landmarks.js): the palace down the main street and a gate tower and
// the town wall on both sides of it from the fields.  Where a shell stands, the same picture without it must differ at the landmark's roof or wall; the haze over
// it only thins as one walks up to it (the shell and the near version share one haze); the palace is drawn once (as it
// is, or as its shell); all shells are one mesh.
//   node preview/test_landmarks.mjs        (after: npm run build)     Env: MARK_Q=phone,low   SITE_DIR=<page>   MARK_STEP=0..2 (the phone tier's step)   MARK_HIDE=1 (no shells: must fail)   MARK_SHOW=1 (the gate's pixels)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', 'landmarks'); fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const check = (what, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${d === undefined ? '' : JSON.stringify(d)}`); };
// [landmark, metres, a point on it: km x, y, height, from km x, y]   (on the palace its roof)
const PALACE = [9.0, 9.498, 19], GATE = [9.0247, 8.90, 14], WALL_L = [8.93, 8.908, 10.5], WALL_R = [9.13, 8.908, 10.5];
const VIEWS = [['palace', 400, PALACE, [8.9975, 9.123]], ['palace', 300, PALACE, [8.9975, 9.19]], ['palace', 250, PALACE, [8.9975, 9.21]], ['palace', 180, PALACE, [8.9975, 9.28]],
  ['gate', 560, GATE, [9.0308, 8.34]], ['gate', 300, GATE, [9.0308, 8.60]], ['gate', 180, GATE, [9.0308, 8.72]],
  ['wall left', 560, WALL_L, [9.0308, 8.34]], ['wall right', 560, WALL_R, [9.0308, 8.34]], ['wall left', 300, WALL_L, [8.96, 8.60]], ['wall right', 300, WALL_R, [9.1, 8.60]], ['wall right', 150, WALL_R, [9.12, 8.75]]];
const s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const tier of (process.env.MARK_Q || 'phone').split(',')) {
  const page = await (await b.newContext({ viewport: { width: 800, height: 360 } })).newPage(); page.setDefaultTimeout(400000); const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => { if (/shader error|not compiled/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${s.address().port}/?q=${tier}${process.env.MARK_STEP ? `&step=${process.env.MARK_STEP}` : ""}&encounters=0&dynres=0`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 500 });
  await page.waitForFunction(() => { const f = window.__preview.game._game.world.far; return f && f.list.length > 3; }, null, { polling: 1000 });
  const seen = {};
  for (const [name, m, [mx, my, wall], [x, y]] of VIEWS) {
    if (tier === 'low' && name !== 'palace' && m < 560) continue;
    const r = await page.evaluate(async ([a, c, kx, ky, h, kind, hide]) => {
      const P = window.__preview, G = P.game._game, W = G.world, T = P.three; P.placeKm(a, c, null, 0); P.face(0);
      const d = P.drawn; while (P.drawn < d + 8) await new Promise((q) => requestAnimationFrame(q));
      if (hide) W.far.mesh.visible = false;
      const cv = T.renderer.domElement, two = document.createElement('canvas'); two.width = cv.width; two.height = cv.height; const g = two.getContext('2d');
      const at = (z, dx = 0) => { const v = W.toLocal(kx + dx, ky, z).project(T.camera); return [Math.round((v.x + 1) / 2 * cv.width), Math.round((1 - v.y) / 2 * cv.height)]; };
      const shoot = async () => { T.renderer.autoClear = true; const f = P.drawn; await new Promise((q) => { const t = () => (P.drawn > f + 1 ? q() : requestAnimationFrame(t)); t(); }); g.drawImage(cv, 0, 0); T.renderer.autoClear = false; };
      const F = W.far, was = F.mesh.visible; await shoot();
      // (the middle one of the brightnesses of a small field: a bird or a leaf does not count)
      const lum = ([px, py]) => { const D = g.getImageData(px - 4, py - 3, 9, 6).data, l = []; for (let i = 0; i < D.length; i += 4) l.push(0.2126 * D[i] + 0.7152 * D[i + 1] + 0.0722 * D[i + 2]); return l.sort((p, q) => p - q)[l.length >> 1]; };
      kind = kind.split(' ')[0];
      // (a wall is long: the middle one of seven places along it, 60 m; at one place a little tree stood before it)
      // (a gate: all of it, 28 m wide and from its foot to its roofs, each pixel with and without the shell, the mean difference.  Its pale beam alone (with, without) is as bright as
      // the land far off that lies behind it; its towers are what one sees)
      const field = () => { const [x0] = at(h, -14 / 1000), [x1] = at(h, 14 / 1000), y0 = at(h + 4)[1], y1 = at(h - 8)[1], w = x1 - x0 + 1, D = g.getImageData(x0, y0, w, y1 - y0 + 1).data, l = []; for (let i = 0; i < D.length; i += 4) l.push(Math.round(0.2126 * D[i] + 0.7152 * D[i + 1] + 0.0722 * D[i + 2])); return { w, l }; };
      const bright = () => (kind === 'wall' ? [-30, -20, -10, 0, 10, 20, 30].map((d) => lum(at(h, d / 1000))).sort((p, q) => p - q)[3] : lum(at(h))); const near = (e) => (e.pieces || []).some((c) => c.userData.boxes.some((B, i) => B[5] && c.getVisibleAt(i)));
      const L = F.list.filter((l) => l.kind === kind).map((l) => l.shown), t = [...W.tiles.values()].filter((e) => e.marks.some((k) => k.kind === kind) && e.group.visible);
      const wall = bright(), A = field(); F.mesh.visible = false; await shoot(); const without = bright(), B = field(); F.mesh.visible = was;
      const apart = kind === 'gate' ? A.l.reduce((n, v, i) => n + Math.abs(v - B.l[i]), 0) / A.l.length : Math.abs(wall - without);
      return { wall, without, apart, A, B, on: F.list.map((l) => [l.kind, l.shown]), shells: L, near: t.map(near), meshes: W.root.children.filter((o) => o.name === 'landmarks_far').length, at: at(h) };
    }, [x, y, mx, my, wall, name, !!process.env.MARK_HIDE]);
    fs.writeFileSync(path.join(OUT, `${tier}_${name}_${m}.png`), await page.screenshot());
    (seen[name] = seen[name] || []).push([m, Math.round(r.wall)]);
    const shell = name === 'palace' ? r.shells[0] : m > 350;
    if (process.env.MARK_SHOW && name === 'gate') for (const [k, o] of [['with', r.A], ['without', r.B]]) { console.log(k, m, JSON.stringify(r.on)); for (let i = 0; i < o.l.length; i += o.w) console.log(o.l.slice(i, i + o.w).join(' ')); }
    if (shell) check(`${tier}: ${name} from ${m} m is seen (the same picture without its shell differs)`, r.apart > 5, { apart: Math.round(r.apart), with: Math.round(r.wall), without: Math.round(r.without), at: r.at });
    if (name === 'palace') check(`${tier}: ${name} from ${m} m is drawn once`, r.shells[0] !== r.near.some(Boolean), { shell: r.shells[0], near: r.near });
    check(`${tier}: all shells are one mesh`, r.meshes === 1, r.meshes);
  }
  for (const [n, l] of Object.entries(seen)) check(`${tier}: ${n} only gets clearer as one walks up to it (its dark parts darker, never paler)`, l.every((v, i) => !i || v[1] <= l[i - 1][1] + 6), l);
  check(`${tier}: no page or shader errors`, !errs.length, errs); await page.close();
}
await b.close(); s.close(); console.log(bad ? `LANDMARKS: ${bad} FAILED` : 'LANDMARKS: ALL PASSED'); process.exit(bad ? 1 : 0);
