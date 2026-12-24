import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(import.meta.dirname, 'out', 'kprobe'); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true }); const NPC = process.env.NPC || 'npc_karna';
const s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await (await b.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true })).newPage(); page.setDefaultTimeout(400000); page.on('pageerror', (e) => console.log('PAGE ERROR', String(e)));
await page.goto(`http://127.0.0.1:${s.address().port}/?q=phone&encounters=0&dynres=0`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 500 });
await page.addStyleTag({ content: 'body>*:not(canvas):not(:has(canvas)){visibility:hidden!important}' });
let bad = false;
for (const mode of (process.env.MODES || 'before,after').split(',')) {
  const r = await page.evaluate(async ([mode, NPC]) => { const G = window.__preview.game._game, R = G.runner, sleep = (ms) => new Promise((q) => setTimeout(q, ms));
    if (R.ctx) { R.dialogue.stopAll(); R.quit(); } if (G.cine) G.endCine(true); if (mode === 'before') await sleep(3000); window.__hole = mode === 'hole'; G.hub.flags.set('ch11.done', mode !== 'before'); if (window.__k) G.despawnNpc(window.__k);
    window.__k = G.spawnNpc({ npcId: NPC, model: NPC, location: null, entityId: 'k_' + mode }); const n = G.npcs.get(window.__k), t0 = performance.now(); while (!n.loaded && performance.now() - t0 < 60000) await sleep(200);
    n.pos.set(G.state.pos.x - G.root.position.x + 3, n.pos.y, G.state.pos.z - G.root.position.z); n.home.copy(n.pos); await sleep(1500); if (mode === 'after' && NPC === 'npc_karna' && !n.rig.root.userData.chest) console.log('no chest'); const names = []; n.rig.root.traverse((o) => { if (o.isMesh) names.push(o.name + ':' + [o.material].flat().map((m) => m.name)); });
    return { body: n.rig.bodyId, wants: n.rig.wants, gave: !!n.rig.root.userData.gave, chest: n.rig.root.userData.chest || null, clips: n.rig.anim && Object.keys(n.rig.anim.by).join(' '), names: names.join(' ') }; }, [mode, NPC]);
  const C = r.chest, clean = mode === 'before' || (C && !C.gaps && C.step_mm[2] <= 6 && C.bump_mm <= 4); if (!clean) bad = true; console.log((r.gave === (mode !== 'before')) && clean ? 'PASS' : 'FAIL', mode, JSON.stringify(r));
  const shots = mode === 'after' && process.env.FEW ? [] : [['front', 'idle', 0, 1.3, 1.4, 1.3, 40], ['side', 'idle', 1.57, 1.3, 1.4, 1.3, 40], ['back', 'idle', 3.14, 1.4, 1.45, 1.3, 40], ['neck', 'idle', 0.4, 1.3, 1.6, 1.45, 20], ['ear_l', 'idle', 1.3, 1.3, 1.66, 1.62, 14], ['ear_r', 'idle', -1.3, 1.3, 1.66, 1.62, 14], ['waist', 'idle', 0.3, 1.3, 1.3, 1.08, 22], ['arm', 'idle', 1.0, 1.3, 1.5, 1.4, 20], ['bow', 'bow_draw', 0.6, 1.8, 1.5, 1.25, 40], ['carry', 'carry', 0.5, 1.8, 1.4, 1.2, 40], ['walk', 'walk', 0.7, 2.6, 1.4, 1.0, 42], ['run', 'run', -0.9, 2.6, 1.5, 1.0, 42], ['seat', 'sit_cross', 0.4, 2.0, 1.2, 0.6, 42], ['far', 'idle', 0.3, 15, 1.6, 1.1, 9], ['far_back', 'walk', 2.9, 15, 1.6, 1.1, 9]];
  for (const [name, clip, a, d, h, look, fov] of mode === 'before' ? shots.filter((x) => /front|neck|ear|far$/.test(x[0])) : shots) {
    await page.evaluate(async ([clip, a, d, h, look, fov]) => { const G = window.__preview.game._game, n = G.npcs.get(window.__k), C = G.camera, A = n.rig.anim; G.state.view = 'free'; const base = G.sceneOf(n.pos), y = n.obj.rotation.y + a;
      if (A && A.by[clip]) { if (!A.act[clip]) { A.act[clip] = A.mixer.clipAction(A.by[clip]); A.w[clip] = 0; } A.act[clip].reset().play(); A.override = clip; }
      const put = () => { C.position.set(base.x + Math.sin(y) * d, base.y + h, base.z + Math.cos(y) * d); C.lookAt(base.x, base.y + look, base.z); C.fov = fov; C.updateProjectionMatrix(); C.updateMatrixWorld(); }; clearInterval(window.__ci); window.__ci = setInterval(put, 4); put(); await new Promise((q) => setTimeout(q, 2200)); }, [clip, a, d, h, look, fov]);
    fs.writeFileSync(path.join(OUT, `${mode}_${name}.png`), await page.screenshot());
  }
}
console.log(bad ? 'FAILED' : 'PASSED'); await b.close(); process.exit(bad ? 1 : 0);
