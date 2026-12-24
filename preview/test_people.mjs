// Everybody a mission puts there is somebody one can see.  On the real page, over all missions and side missions:
//   all      each person of a spawn_npc (every pair of a character and a model once) is put down by the game itself, as the
//            mission does it, and ends with at least one drawn mesh, higher than 0.3 m (small animals: LOW, each with its height); an animal is no man;
//   groups   the groups of people put down as one thing (src/game/folk_groups.js: the Pandavas in the tunnel, the Naga
//            families, the torch-bearers), each in its own stage: real bodies, drawn, not in one another, with pictures.
// Found before it: six groups were an empty object; the player led nobody home.
//   node preview/test_people.mjs        (after: npm run build)   PEOPLE_PARTS=all,groups   PEOPLE_ONLY=ch04,...   PEOPLE_FROM=0/4 (the first of 4 shares)
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs'; import { knownParts } from './part_names.mjs';
knownParts('PEOPLE_PARTS', ['all', 'groups']);
const require = createRequire(import.meta.url); let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'people'), DIR = path.join(HERE, '../game/missions'); fs.mkdirSync(OUT, { recursive: true });
const PARTS = (process.env.PEOPLE_PARTS || 'all,groups').split(','), ONLY = (process.env.PEOPLE_ONLY || '').split(',').filter(Boolean), [share, of] = (process.env.PEOPLE_FROM || '0/1').split('/').map(Number);
const LOW = [[/vulture|bird|parrot|peacock|crow|jackal|mongoose|snake|cobra|hen|cock|fish|gharial/, 0.1], [/lying|sleep|dead|fallen/, 0.12]];
const GROUPS = [['ch04_deed_the_tunnel', 'forest_path'], ['ch04_deed_the_tunnel', 'river_run'], ['ch06_picket_at_the_fire', 'river_path'], ['ch06_warn_the_naga_village', 'gather'], ['ch08_the_nishada_king', 'quiet_way'], ['ch11_shadow_on_the_forest_road_k', 'shadow'], ['ch12_wine_from_kichakas_house', 'empty_hall'], ['ch02_karnas_challenge', 'lamps'], ['ch18_the_turning_of_the_sun', 'the_bed']].filter(([m]) => !ONLY.length || ONLY.some((o) => m.startsWith(o)));
const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort(), asked = new Map(), props = new Set();
for (const f of files) { const id = f.slice(0, -5); const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (o.do === 'spawn_npc') { const k = `${o.npc || ''}|${o.model || ''}`; if (!asked.has(k)) asked.set(k, { mission: id, npcId: o.npc || null, model: o.model, localId: o.id, location: o.location }); } if (o.do === 'spawn_prop') props.add(`${id}|${o.model}`); Object.values(o).forEach(walk); } }; if (!ONLY.length || ONLY.some((o) => id.startsWith(o))) walk(JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))); }
const server = await serve(0), port = server.address().port, browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0; const check = (what, ok, more) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${more === undefined ? '' : JSON.stringify(more).slice(0, 1500)}`); };
const open = async (mission) => {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true }), page = await ctx.newPage(), errors = []; page.setDefaultTimeout(240000); page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  await page.goto(`http://127.0.0.1:${port}/?q=low&mission=${mission}`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && window.__preview.game && (window.__preview.ready || window.__preview.errors.length));
  // the drawn meshes of a person and how high they reach (m)
  await page.evaluate(() => { window.__drawn = (n) => { n.obj.updateMatrixWorld(true); let meshes = 0, lo = 1e9, hi = -1e9; const v = n.obj.position.clone(), walk = (o) => { if (o.visible === false) return; if (o.isMesh && o.geometry && o.geometry.attributes.position && o.geometry.attributes.position.count > 2 && o.material && o.material.visible !== false) { meshes++; const G = o.geometry, sk = o.isSkinnedMesh; if (sk) { for (const b of o.skeleton.bones) { b.getWorldPosition(v); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); } } else { if (!G.boundingBox) G.computeBoundingBox(); for (const x of [G.boundingBox.min.x, G.boundingBox.max.x]) for (const y of [G.boundingBox.min.y, G.boundingBox.max.y]) for (const z of [G.boundingBox.min.z, G.boundingBox.max.z]) { v.set(x, y, z).applyMatrix4(o.matrixWorld); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); } } } o.children.forEach(walk); }; walk(n.obj); if (n.mountObj) walk(n.mountObj.isObject3D ? n.mountObj : n.obj); return { meshes, h: meshes ? +(hi - lo).toFixed(2) : 0 }; }; });
  return { page, ctx, errors, E: (f, a) => page.evaluate(f, a), frames: async (k) => { const f0 = await page.evaluate(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k); } };
};
if (PARTS.includes('all')) {
  const list = [...asked.values()].filter((_, i) => i % of === share), bad = [], heights = [], P = await open('ch04_deed_the_tunnel'); console.log(`== ${list.length} of ${asked.size} pairs of a character and a model`);
  try {
    for (let i = 0; i < list.length; i += 12) {
      const some = list.slice(i, i + 12), got = await P.E(async (L) => {
        const g = window.__preview.game._game, ids = L.map((r, k) => { try { return g.spawnNpc({ npcId: r.npcId, model: r.model, localId: `people_${k}`, entityId: `people_${k}_${Math.random().toString(36).slice(2)}` }); } catch (e) { return { error: String(e).slice(0, 200) }; } }), out = [], t0 = performance.now();
        const N = ids.map((id) => (typeof id === 'string' ? g.npcs.get(id) : null)); while (N.some((n) => n && !n.loaded && !n.gone) && performance.now() - t0 < 120000) await new Promise((r) => setTimeout(r, 50));
        const t1 = performance.now(), still = (n) => n && !n.gone && (!n.role || (n.role.animal && !(n.animal || (n.animalObj && n.animalObj.visible)))); while (N.some(still) && performance.now() - t1 < 25000) await new Promise((r) => setTimeout(r, 50));          // (an animal takes the body's place a moment later: acting.js)
        for (let k = 0; k < L.length; k++) { const n = N[k]; out.push(!n ? { error: (ids[k] || {}).error || 'nobody was put down' } : { ...window.__drawn(n), loaded: !!n.loaded, none: !!n.noBody, body: n.charId, man: !!(n.role && n.role.animal && !n.animalObj), as: n.role && n.role.animal }); if (n) g.despawnNpc(n.id); }
        return out;
      }, some);
      got.forEach((r, k) => { const q = some[k], low = (LOW.find(([re]) => re.test(q.model || '')) || [0, 0.3])[1]; heights.push(r.h || 0); if (r.error || !r.loaded || r.none || r.man || !(r.meshes > 0) || !(r.h >= low)) bad.push({ ...q, ...r }); });
    }
  } catch (e) { check('the round over everybody ran to its end', false, String(e).slice(0, 300)); }
  check(`everybody a mission puts there is drawn (${heights.length} looked at)`, heights.length === list.length && !bad.length, { bad: bad.length, first: bad.slice(0, 8) }); for (const b of bad.slice(8)) console.log('     ', JSON.stringify(b)); heights.sort((a, b) => a - b); console.log('      the lowest:', heights.slice(0, 5).join(' '), 'the highest:', heights.slice(-3).join(' '));
  check('no page errors', !P.errors.length, P.errors); await P.ctx.close();
}
if (PARTS.includes('groups')) for (const [mission, stage] of GROUPS) {
  console.log(`== ${mission} ${stage}`); const P = await open(mission), { page, E, frames } = P;
  try {
    await E(([id, st]) => { const W = window.__preview, g = W.game._game; g.flags.set('chapter', g.def.chapter); if (/_k$/.test(id)) g.flags.set('dharma.side', 'kaurava'); const s = g.def.stages.find((x) => x.id === st), a = s.on_enter.find((x) => x.do === 'spawn_prop' && x.location); W.game.teleport(a.location, 9); if (!g.runner.busy) W.game.army().start(id); W.game.army().jump(st); g.sys.hurtHero = () => {}; }, [mission, stage]);
    const there = await page.waitForFunction(() => { const g = window.__preview.game._game, G = [...g.sys.folk.groups.values()][0]; if (g.runner.dialogue && g.runner.dialogue.current) g.bus.emit('SkipConversation', {}); return G && G.who.length && G.who.every((n) => n.loaded) && !g.cine && !(g.hub.dark && g.hub.dark()); }, null, { timeout: 240000 }).then(() => true, () => false); check('they are there, with bodies', there);
    await frames(10);
    // each one by himself: the player stands 6 m from him and looks at him.  (On a phone nobody is drawn who is not in the picture, and past 20 m only
    // the twelve nearest: src/render/crowd.js.  Asked while he was behind the camera, or in a scene, he had "no meshes")
    const N = await E(() => [...window.__preview.game._game.sys.folk.groups.values()][0].who.length), who = [], rows = [];
    const to = (i, d) => E(([k, m]) => { const g = window.__preview.game._game, n = [...g.sys.folk.groups.values()][0].who[k], h = g.heroF0(); if (g.runner.dialogue.current) g.bus.emit('SkipConversation', {}); if (!n || g.cine) return false; let a = Math.atan2(h.x - n.pos.x, h.z - n.pos.z), at = h; if (m) { const free = (b) => g.onGround(g.free(n.pos.clone().add({ x: Math.sin(b) * m, y: 0, z: Math.cos(b) * m }), 2, 0.4)); at = free(a); g.sys.putHero(at, a + Math.PI); } const y = Math.atan2(n.pos.x - at.x, n.pos.z - at.z); g.state.yaw = g.state.camYaw = y + 0.22; g.state.camPitch = -0.15; g.state.camDist = 3.5; return true; }, [i, d]);
    const see = (i) => E((k) => { const g = window.__preview.game._game, G = [...g.sys.folk.groups.values()][0], n = G && G.who[k]; if (!n) return { gone: true }; const h = g.heroF0(), c = g.c.camera, v = c.position.clone().copy(g.sceneOf(n.pos)); v.y += 0.9; v.project(c); return { is: n.npcId || n.model, asked: n.charId, loaded: !!n.loaded, in_picture: Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1, ...window.__drawn(n), act: n.act && n.act.id, off: +Math.hypot(n.pos.x - G.p.pos.x, n.pos.z - G.p.pos.z).toFixed(1), from_hero: +Math.hypot(n.pos.x - h.x, n.pos.z - h.z).toFixed(1), obj: n.obj.visible !== false, body: n.rig ? n.rig.root.visible : null, before_the_lens: !!(n.rig && n.rig.lens) }; }, i);
    for (let i = 0; i < N; i++) { let w = null; for (let k = 0; k < 14; k++) { await to(i, k % 5 ? 0 : 6); await frames(3); w = await see(i); if (w.meshes > 0 && w.in_picture && w.from_hero < 12) break; } who.push(w); if (i < 4) await page.screenshot({ path: path.join(OUT, `${mission}_${stage}_1_${i}.jpg`), type: 'jpeg', quality: 80 }); rows.push(JSON.stringify(w)); }
    for (const x of rows) console.log('      ', x); check('each is drawn and stands as a person, seen from 6 m', who.length > 1 && who.every((w) => w.meshes > 0 && w.h > 0.3 && w.in_picture && w.from_hero < 12), { of: N, wrong: who.filter((w) => !(w.meshes > 0 && w.h > 0.3 && w.in_picture && w.from_hero < 12)).map((w) => w.is) });
    const near = await E(() => { const G = [...window.__preview.game._game.sys.folk.groups.values()][0]; let d = 9; for (const a of G.who) for (const b of G.who) if (a !== b) d = Math.min(d, Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z)); return { near: +d.toFixed(2), boat: !!G.boat }; }); check('nobody stands in another', near.boat || near.near > 0.45, near);
    // ahead a little way: those who are led come along
    const led = await E(() => { const g = window.__preview.game._game, G = [...g.sys.folk.groups.values()][0]; return !!(G && (G.p.escort || G.p.lead)); });
    if (led) { await page.keyboard.down('KeyW'); await frames(90); await page.keyboard.up('KeyW'); await frames(20); await to(0, 0); await frames(3); await page.screenshot({ path: path.join(OUT, `${mission}_${stage}_2_on_the_way.jpg`), type: 'jpeg', quality: 80 }); const t = []; for (let i = 0; i < N; i++) t.push(await see(i)); check('they come along', t.every((w) => !w.gone && w.off < 12), t.map((w) => [w.is, w.off])); }
  } catch (e) { check('the test ran to its end', false, String(e).slice(0, 300)); await page.screenshot({ path: path.join(OUT, `${mission}_${stage}_x.jpg`), type: 'jpeg' }).catch(() => {}); }
  check('no page errors', !P.errors.length, P.errors); await P.ctx.close();
}
await browser.close(); server.close(); console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
