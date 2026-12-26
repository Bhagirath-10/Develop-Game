// Throwaway: four men with their hands behind the back, from three sides, whole and simple body, with several aims of the arms.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(import.meta.dirname, 'out', 'zzhands'); fs.mkdirSync(OUT, { recursive: true });
const WHO = (process.env.WHO || 'npc_krishna:krishna,npc_bhishma:bhishma_white,npc_s_old_chamberlain:chamberlain').split(',').map((x) => x.split(':'));
const AIMS = { old: [[0.3, -0.85, -0.4], [-0.8, 0.1, -0.55]], ...JSON.parse(process.env.AIMS || fs.readFileSync(path.join(import.meta.dirname, 'zzaims.json'), 'utf8')) };
const server = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 640, height: 640 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })).newPage(); p.setDefaultTimeout(600000); let bad = 0; p.on('pageerror', (e) => { bad++; console.log('PAGE ERROR', String(e).slice(0, 200)); });
await p.goto(`http://127.0.0.1:${server.address().port}/?q=phone&step=0&title=0&events=0&aa=1`); await p.waitForFunction(() => window.__preview && window.__preview.game && window.__preview.ready, null, { timeout: 900000 });
await p.evaluate(async (WHO) => {
  const g = window.G = window.__preview.game._game; if (window.__preview.ui && window.__preview.ui.skipToPlay) window.__preview.ui.skipToPlay();
  const s = document.createElement('style'); s.textContent = 'body > *:not(canvas):not(#view) { opacity: 0 !important; }'; document.head.append(s);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), km = { ...g.f0ToKm(g.heroF0()), x: 9.0, y: 9.338 }, F = (e, n, u) => { const q = g.kmToF0(km); q.x += e; q.z -= n; g.onGround(q); q.y += u; return q; };
  g.setHour(10); const back = () => g.placeHero(F(0, -9, 0), 0); back(); await wait(6000); back(); window.F0 = F; window.IDS = [];
  WHO.forEach(([npc, model], i) => { const id = 'zz_' + i; g.hub.npcs.spawn({ entityId: id, npcId: npc, localId: id, model, location: null }); g.placeNpc(g.npcs.get(id), F((i - (WHO.length - 1) / 2) * 2.2, 0, 0)); window.IDS.push(id); });
  window.TURN = (deg) => WHO.forEach((w, i) => { const m = g.npcs.get('zz_' + i), q = F((i - (WHO.length - 1) / 2) * 2.2, 0, 0), y = deg * Math.PI / 180; g.placeNpc(m, q); m.home = q.clone(); m.yaw = y; if (m.obj) m.obj.rotation.y = y; m.faceTarget = q.clone(); m.faceTarget.x += Math.sin(y) * 8; m.faceTarget.z += Math.cos(y) * 8; g.acting.perform('zz_' + i, 'stately', {}); });
  g.state.view = 'free'; window.AT = 0; setInterval(() => { const x = (window.AT - (WHO.length - 1) / 2) * 2.2; g.camera.position.copy(g.sceneOf(F(x, -1.75, 1.3))); g.camera.lookAt(g.sceneOf(F(x, 0, 1.15))); }, 15);
}, WHO);
await p.waitForFunction(() => window.IDS.every((i) => { const n = window.G.npcs.get(i); return n && n.rig; }), null, { timeout: 300000 }); await p.waitForTimeout(8000);
const frames = async (k) => { const f = await p.evaluate(() => window.__preview.frames); await p.waitForFunction((x) => window.__preview.frames >= x, f + k); };
await p.evaluate(() => { globalThis.__WHOLE = true; });
const AIMS2 = { a: AIMS.a, b: AIMS.b }; await frames(30);
for (const [aim, [u, f]] of Object.entries(AIMS2)) for (const [side, deg] of [['side', 90], ['behind', 180]]) for (const [i, [npc]] of WHO.entries()) {
  await p.evaluate(([u, f, deg, i]) => { const A = window.__ACTS.stately.pose; A.armR = [...u, ...f, 1]; A.armL = [-u[0], u[1], u[2], -f[0], f[1], f[2], 1]; window.TURN(deg); window.AT = i; }, [u, f, deg, i]);
  await frames(8); await p.screenshot({ path: `${OUT}/near_${npc}_${aim}_${side}.jpg`, type: 'jpeg', quality: 92 });
  const w = await p.evaluate((i) => { const r = window.G.npcs.get('zz_' + i).rig; return { detailOn: r.detailOn, whole: r.far ? r.far.hide.filter((o) => o.visible && o.layers.mask).length : null, of: r.far ? r.far.hide.length : null, simple: !!(r.far && r.far.mesh.visible) }; }, i);
  const ok = w.whole > 0 && !w.simple; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${npc} ${aim} ${side}: his whole body is drawn ${JSON.stringify(w)}`);
}
console.log(bad ? 'FAILED' : 'PASSED'); await b.close(); process.exit(bad ? 1 : 0);
