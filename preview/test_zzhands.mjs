// Throwaway: four men with their hands behind the back, from three sides, whole and simple body, with several aims of the arms.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(import.meta.dirname, 'out', 'zzhands'); fs.mkdirSync(OUT, { recursive: true });
const WHO = (process.env.WHO || 'npc_krishna:krishna,npc_bhishma:bhishma_white,npc_arjuna:prince,npc_vidura:minister,npc_s_old_chamberlain:chamberlain').split(',').map((x) => x.split(':'));
const AIMS = { old: [[0.3, -0.85, -0.4], [-0.8, 0.1, -0.55]], ...JSON.parse(process.env.AIMS || fs.readFileSync(path.join(import.meta.dirname, 'zzaims.json'), 'utf8')) };
const server = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1300, height: 560 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })).newPage(); p.setDefaultTimeout(600000); let bad = 0; p.on('pageerror', (e) => { bad++; console.log('PAGE ERROR', String(e).slice(0, 200)); });
await p.goto(`http://127.0.0.1:${server.address().port}/?q=phone&step=0&title=0&events=0&aa=1`); await p.waitForFunction(() => window.__preview && window.__preview.game && window.__preview.ready, null, { timeout: 900000 });
await p.evaluate(async (WHO) => {
  const g = window.G = window.__preview.game._game; if (window.__preview.ui && window.__preview.ui.skipToPlay) window.__preview.ui.skipToPlay();
  const s = document.createElement('style'); s.textContent = 'body > *:not(canvas):not(#view) { opacity: 0 !important; }'; document.head.append(s);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), km = { ...g.f0ToKm(g.heroF0()), x: 9.0, y: 9.338 }, F = (e, n, u) => { const q = g.kmToF0(km); q.x += e; q.z -= n; g.onGround(q); q.y += u; return q; };
  g.setHour(10); const back = () => g.placeHero(F(0, -9, 0), 0); back(); await wait(6000); back(); window.F0 = F; window.IDS = [];
  WHO.forEach(([npc, model], i) => { const id = 'zz_' + i; g.hub.npcs.spawn({ entityId: id, npcId: npc, localId: id, model, location: null }); g.placeNpc(g.npcs.get(id), F((i - (WHO.length - 1) / 2) * 1.15, 0, 0)); window.IDS.push(id); });
  window.TURN = (deg) => WHO.forEach((w, i) => { const m = g.npcs.get('zz_' + i), q = F((i - (WHO.length - 1) / 2) * 1.15, 0, 0), y = deg * Math.PI / 180; g.placeNpc(m, q); m.home = q.clone(); m.yaw = y; if (m.obj) m.obj.rotation.y = y; m.faceTarget = q.clone(); m.faceTarget.x += Math.sin(y) * 8; m.faceTarget.z += Math.cos(y) * 8; g.acting.perform('zz_' + i, 'stately', {}); });
  g.state.view = 'free'; setInterval(() => { g.camera.position.copy(g.sceneOf(F(0, -4.4, 1.35))); g.camera.lookAt(g.sceneOf(F(0, 0, 1.0))); }, 15);
}, WHO);
await p.waitForFunction(() => window.IDS.every((i) => { const n = window.G.npcs.get(i); return n && n.rig; }), null, { timeout: 300000 }); await p.waitForTimeout(8000);
const frames = async (k) => { const f = await p.evaluate(() => window.__preview.frames); await p.waitForFunction((x) => window.__preview.frames >= x, f + k); };
for (const body of ['whole', 'simple']) for (const [aim, [u, f]] of Object.entries(AIMS)) for (const [side, deg] of [['side', 90], ['behind', 180], ['quarter', 140]]) for (const head of [0, 0.9]) {
  await p.evaluate(([body, u, f, deg, head]) => { globalThis.__HEAD = head; window.__crowd.force = body === 'simple' ? 'all' : undefined; const A = window.__ACTS.stately.pose; A.armR = [...u, ...f, 1]; A.armL = [-u[0], u[1], u[2], -f[0], f[1], f[2], 1]; window.TURN(deg); }, [body, u, f, deg, head]);
  await frames(9); await p.screenshot({ path: `${OUT}/${body}_${aim}_${side}${head ? '_head' : ''}.jpg`, type: 'jpeg', quality: 90 });
  if (side === 'behind' && !head) console.log(body, aim, JSON.stringify(await p.evaluate(() => window.IDS.map((i) => { const n = window.G.npcs.get(i), B = n.rig.bones, V = n.pos.constructor, c = n.obj.rotation.y, L = (b) => { if (!B[b]) return null; const v = new V(); B[b].getWorldPosition(v); v.sub(n.obj.position); return [v.x * Math.cos(c) - v.z * Math.sin(c), v.y, v.x * Math.sin(c) + v.z * Math.cos(c)].map((x) => Math.round(x * 100)); }; return [n.npcId || i, n.model, n.rig.detailOn, 'act ' + (n.act && n.act.id), 'handR', L('DEF-hand.R'), 'handL', L('DEF-hand.L'), 'elbowR', L('DEF-forearm.R'), 'shoulderR', L('DEF-upper_arm.R'), 'spine', L('DEF-spine.001')].join(' '); }))));
}
console.log(bad ? 'FAILED' : 'PASSED: pictures only'); await b.close(); process.exit(bad ? 1 : 0);
