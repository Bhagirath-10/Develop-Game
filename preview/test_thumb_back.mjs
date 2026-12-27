// Turning back with the thumb, in the page: a phone's stick (real touches), his chariot with its nose at a wall and the
// mission's ox cart in the river.  He pushes up till it stops, then pulls down, straight and to both sides, and holds: the team
// must be 8 m away from the wall, or on dry land.  Prints the way it takes; pictures at the stop and at the end.
//   node preview/test_thumb_back.mjs        (after npm run build; node only: test_island.mjs)      Pictures: out/thumb_back
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out/thumb_back'); fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const check = (what, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${d === undefined ? '' : JSON.stringify(d)}`); };
const server = await serve(Number(process.env.PORT || 0)), browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true }), page = await ctx.newPage(), errors = []; page.setDefaultTimeout(240000); page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  await page.goto(`http://127.0.0.1:${server.address().port}/?q=phone&title=0&events=0&townlife=0&wild=0`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (f, a) => page.evaluate(f, a), frames = async (k) => { const n = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, n + k); };
  const cdp = await ctx.newCDPSession(page), at = { x: 144, y: 252, id: 0 }, touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });
  // the thumb from the middle of the stick: a = 0 up, PI down; held till done() or so many seconds of the game
  const thumb = async (a, s, what) => {
    await E(() => { window.__t0 = window.__way.t; }); await touch('touchStart', at); await touch('touchMove', { ...at, x: at.x + Math.sin(a) * 45, y: at.y - Math.cos(a) * 45 });
    const r = await page.waitForFunction(([w, max]) => { const W = window.__way, t = W.t - window.__t0; return W[w]() ? { t: +t.toFixed(1), done: true } : t > max ? { t: +t.toFixed(1), done: false } : null; }, [what, s], { timeout: process.env.CI ? 900000 : 240000, polling: 100 }); const v = await r.jsonValue(); await touch('touchEnd'); return v;
  };
  await E(() => { const g = window.__preview.game._game; if (g.runner.busy && g.runner.abort) g.runner.abort('test'); const h = window.__preview.hero._h, m = h.mount, W = window.__way = { t: 0, log: [], still: 0 };
    const drive = m.drive; m.drive = function (dt, s) { drive.call(this, dt, s); const x = this.chariot; if (!x) return; W.t += dt; W.still = x.speed < 0.15 && !x.backV ? W.still + dt : 0; W.gone = W.wall ? x.pos.distanceTo(W.wall) : 0; W.deep = h.world.heightAt(x.pos, false); W.deep = W.deep === null ? 0 : 0.65 - W.deep;
      if (Math.floor(W.t) !== W.sec) { W.sec = Math.floor(W.t); W.log.push([W.sec, +(x.pos.x - W.x0).toFixed(1), +(x.pos.z - W.z0).toFixed(1), Math.round(x.yaw * 57.3), +W.deep.toFixed(2)].join('/')); } };
    W.stopped = () => W.still > 1.5; W.free = () => W.gone > 5;          // (held straight back he drives a ring of 8 m across: that far off he never is)
    W.dry = () => W.deep < -0.15; });
  const put = (o) => E((q) => { const h = window.__preview.hero._h, m = h.mount, x = m.chariot, W = window.__way; const p = q.p; x.pos.set(p[0], 0, p[1]); const y = h.world.heightAt(x.pos, false); x.pos.y = y === null ? 0 : y; x.yaw = q.yaw; x.speed = 0; m.gait = 0; m.back = 0; m.tight = 0; h.state.pos.copy(x.pos); h.state.yaw = x.yaw; h.state.camYaw = q.yaw; W.x0 = p[0]; W.z0 = p[1]; W.still = 0; W.log = []; W.sec = -1; W.wall = null; }, o);
  const picture = async (n) => { await frames(2); await page.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 80, timeout: 300000 }); };
  const PULLS = [['straight back', Math.PI], ['back and left', Math.PI + 0.6], ['back and right', Math.PI - 0.6]];
  const turnBack = async (name, spot, done, max) => {
    for (const [i, [pull, a]] of PULLS.entries()) {
      await put(spot); await frames(2); const into = await thumb(0, 40, 'stopped'); await E(() => { const W = window.__way; W.wall = window.__preview.hero._h.mount.chariot.pos.clone(); W.at = W.deep; W.log.push('BACK'); }); if (!i) await picture(name + '_1_stopped');
      const r = await thumb(a, max, done), w = await E(() => ({ deep: +window.__way.at.toFixed(2), way: window.__way.log })); await picture(`${name}_${i + 2}_${pull.replace(/ /g, '_')}`);
      check(`${name}, thumb ${pull}: it comes away`, into.done && r.done, { stopped_after_s: into.t, away_after_s: r.t, water_m: w.deep }); console.log('      s/x/z/degrees/depth ' + w.way.join(' '));
    }
  };
  // his own chariot and a wall of the town: a flat one with 14 m of open ground before it
  await E(async () => { const h = window.__preview.hero._h, m = h.mount; if (!m.chariot) await m.spawnChariot('chariot', 0); m.board(true); }); await frames(3);
  const wall = await E(() => { const h = window.__preview.hero._h, V = h.state.pos.clone(), c = V.constructor; for (let r = 0; r < 160; r += 8) for (let k = 0; k < 16; k++) { const p = new c(V.x + Math.sin(k * 0.3927) * r, 0, V.z + Math.cos(k * 0.3927) * r), y = h.world.heightAt(p, false); if (y === null) continue; p.y = y;
      for (let j = 0; j < 24; j++) { const a = j * Math.PI / 12, f = new c(Math.sin(a), 0, Math.cos(a)), s = new c(f.z, 0, -f.x), ray = (o, d) => { for (let l = 1; l <= d; l += 0.5) if (h.wallAhead(p.clone().addScaledVector(s, o), f, l)) return l; return null; }; const L = ray(0, 16); if (L === null || L < 9) continue; const A = ray(-2.5, 16), B = ray(2.5, 16); if (A === null || B === null || Math.abs(A - L) > 0.6 || Math.abs(B - L) > 0.6) continue;
        let open = true; for (let u = -8; u < L - 1 && open; u += 1) for (const o of [-3, 0, 3]) { const q = p.clone().addScaledVector(f, u).addScaledVector(s, o), z = h.world.heightAt(q, false), fl = h.floorAt(q, p.y + 0.5); if (z === null || Math.abs(z - y) > 0.6 || h.bumpInto(q) || h.treeAt(q) || (fl !== null && Math.abs(fl - y) > 0.7)) { open = false; break; } } if (open) return { p: [p.x, p.z], yaw: a, metres: L }; } } return null; });
  check('a wall with open ground before it is found', !!wall, wall); if (wall) for (const d of [0.25, -0.25]) await turnBack(`wall_${d > 0 ? 'left' : 'right'}`, { p: wall.p, yaw: wall.yaw + d }, 'free', 45);
  // the mission's ox cart at the Yamuna below Indraprastha, 9 m from the water, its nose to the river
  await E(() => { const v = window.__preview, h = v.hero._h, m = h.mount; if (m.driving) m.leaveChariot(); v.teleportKm(6.036, 6.9); const l = v.land; return l && l.ready ? l.ready(6.036, 6.9).then(() => 1) : 0; }); await frames(6);
  const shore = await E(async () => { const v = window.__preview, h = v.hero._h, g = v.game._game; g.sys.takeCart('ox'); h.mount.board(true); const c = h.state.pos.clone(), q = c.clone(); let n = 0; while (n++ < 120) { q.x += 0.5; const y = h.world.heightAt(q, false); if (y !== null && y < 0.65) break; } return { p: [q.x - 9, q.z], yaw: Math.PI / 2, driving: h.mount.driving }; }); await frames(4);
  check('he sits on the ox cart by the river', shore.driving, shore); await turnBack('river', shore, 'dry', 45);
  check('no page error', !errors.length, errors.slice(0, 3));
} catch (e) { check('the test ran to its end', false, String(e).slice(0, 400)); } finally { await browser.close(); server.close(); }
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
