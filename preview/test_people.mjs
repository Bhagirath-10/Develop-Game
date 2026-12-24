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
    const see = () => E(() => { const g = window.__preview.game._game, G = [...g.sys.folk.groups.values()][0]; if (!G) return { gone: true }; const h = g.heroF0(), W = G.who; let near = 9; for (const a of W) for (const b of W) if (a !== b) near = Math.min(near, Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z)); return { model: G.p.model, who: W.map((n) => ({ is: n.npcId || n.model, ...window.__drawn(n), act: n.act && n.act.id, off: +Math.hypot(n.pos.x - G.p.pos.x, n.pos.z - G.p.pos.z).toFixed(1), from_hero: +Math.hypot(n.pos.x - h.x, n.pos.z - h.z).toFixed(1), seen: n.obj.visible !== false })), near: +near.toFixed(2), boat: !!G.boat }; });
    const shot = async (tag, dist) => { await E((d) => { const g = window.__preview.game._game, G = [...g.sys.folk.groups.values()][0]; if (!G) return; const h = g.heroF0(), m = G.who.reduce((s, n) => ({ x: s.x + n.pos.x / G.who.length, z: s.z + n.pos.z / G.who.length }), { x: 0, z: 0 }), a = Math.atan2(h.x - m.x, h.z - m.z); if (d) g.sys.putHero(g.onGround(g.free(G.p.pos.clone().set(m.x + Math.sin(a) * d, G.p.pos.y, m.z + Math.cos(a) * d), 4, 0.5))); const q = g.heroF0(); g.state.yaw = g.state.camYaw = Math.atan2(m.x - q.x, m.z - q.z); g.state.camPitch = -0.2; g.state.camDist = 4.5; }, dist); await frames(6); await page.screenshot({ path: path.join(OUT, `${mission}_${stage}_${tag}.jpg`), type: 'jpeg', quality: 80 }); };
    await shot('1', 6); const s = await see(); check('each is drawn and stands as a person', !s.gone && s.who.length > 1 && s.who.every((w) => w.meshes > 0 && w.h > 0.3 && w.seen), s); check('nobody stands in another', s.boat || s.near > 0.45, s.near);
    // ahead a little way: those who are led come along
    const led = await E(() => { const g = window.__preview.game._game, G = [...g.sys.folk.groups.values()][0]; return !!(G && (G.p.escort || G.p.lead)); });
    if (led) { await page.keyboard.down('KeyW'); await frames(90); await page.keyboard.up('KeyW'); await frames(20); await shot('2_on_the_way', 0); const t = await see(); check('they come along', !t.gone && t.who.every((w) => w.off < 12), t); }
  } catch (e) { check('the test ran to its end', false, String(e).slice(0, 300)); await page.screenshot({ path: path.join(OUT, `${mission}_${stage}_x.jpg`), type: 'jpeg' }).catch(() => {}); }
  check('no page errors', !P.errors.length, P.errors); await P.ctx.close();
}
await browser.close(); server.close(); console.log(failed ? `${failed} FAILED` : 'PASSED'); process.exit(failed ? 1 : 0);
