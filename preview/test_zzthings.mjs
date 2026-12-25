import path from 'node:path'; import fs from 'node:fs'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const { serve } = await import('./serve.mjs'), require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out/zzthings'); fs.mkdirSync(OUT, { recursive: true });
const L = [['ch14_the_first_morning_k', 'dawn', 'arm', 'obj_weapon_cart', 14], ['ch14_the_first_morning_p', 'dawn', 'arm', 'obj_weapon_cart', 14], ['ch15_the_elephant_screen_p', 'elephant', 'torches', 'obj_fire_pots', 15], ['side_w_physician', 'gather', 'neem', 'obj_neem_tree', 4], ['ch11_kirmiras_road_p', 'banyan_night', 'fruit', 'obj_bilva_tree', 11], ['ch01_ekalavya', 'bind_wound', 'pick_neem', 'obj_neem_trees', 1], ['ch01_iron_for_the_smith', 'load_iron', 'load_bars', 'obj_iron_boat', 1], ['ch01_raising_the_arena', 'raise_pavilion', 'grab_ropes', 'obj_pavilion_post', 1], ['ch13_prep_fresh_horses', 'pick_horses', 'inspect', 'obj_horse_line', 13], ['ch13_the_camp_ditches_p', 'dig', 'tools', 'obj_spades', 13], ['ch15_karna_takes_the_field', 'dusk', 'horses', 'obj_karna_chariot', 15], ['ch15_the_night_of_torches', 'torches', 'light', 'obj_reserve_chariot', 15]].filter((x) => !process.env.ONLY || process.env.ONLY.split(',').some((k) => x[0].includes(k)));
const s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [m, stage, goal, thing, ch] of L) {
  const page = await (await b.newContext({ viewport: { width: 800, height: 360 } })).newPage(); page.setDefaultTimeout(200000); page.on('pageerror', (e) => console.log('PAGE ERROR', m, String(e).slice(0, 200)));
  try {
    await page.goto(`http://127.0.0.1:${s.address().port}/?q=phone&skipintro=1&encounters=0&dynres=0&townlife=0&chapter=${ch}&mission=${m}`); await page.waitForFunction(() => window.__preview && window.__preview.ready && window.__preview.game, null, { polling: 300 });
    const got = await page.evaluate(async ([m, stage, goal, thing]) => {
      const W = window.__preview, g = W.game._game, fr = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); }, until = async (f, ms) => { const t = performance.now(); while (performance.now() - t < ms) { if (f()) return true; await fr(3); } return false; };
      g.sys.hurtHero = () => {}; const d = g.def || {}, on = (d.stages || []).flatMap((x) => x.on_enter || []).find((x) => x.do === 'spawn_prop' && x.id === thing); if (!on) return { nospawn: true, def: d.id };
      if (!g.runner.busy) W.game.army().start(m); await until(() => g.runner.ctx, 8000);
      const inside = d.stages.find((x) => (x.on_enter || []).includes(on)).id, order = d.stages.map((x) => x.id); W.game.teleport(on.location, 9);
      const ob = d.stages.find((x) => x.id === stage).objectives.find((o) => o.id === goal), late = ob.params.after;
      if (inside !== stage) { W.game.army().jump(inside); await until(() => [...g.props.values()].some((p) => p.localId === thing), 20000); } W.game.army().jump(stage);
      if (late) { g.runner.ctx.doneObjectives.add(late); }
      await until(() => g.sys.pickups.some((p) => p.objectiveId === goal), 60000); await fr(40);
      const h = g.heroF0(), P = g.sys.pickups.filter((p) => p.objectiveId === goal), T = [...g.props.values()].filter((p) => p.localId === thing), D = (a, c) => +Math.hypot(a.x - c.x, a.z - c.z).toFixed(1), t = T[0], seen = t && (t.look || t.obj), c = P[0] && P[0].pos, spawn = g.locF0(on.location);
      window.__see = { t, P }; if (t && c) { const q = seen.position && seen.position.lengthSq() ? seen.position : t.pos; g.camOverride = () => { const a = g.sceneOf(q.clone()), k = a.clone(); const dx = c.x - q.x, dz = c.z - q.z, l = Math.hypot(dx, dz) || 1; k.x += dx / l * 7 + dz / l * 2; k.z += dz / l * 7 - dx / l * 2; k.y += 3; a.y += 0.8; return { pos: k, look: a }; }; await fr(50); }
      return { stage: g.runner.ctx && g.runner.ctx.stageId, inside, marks: P.length, things: T.length, model: t && t.model, mark_to_thing: t ? P.map((p) => D(p.pos, seen.position && seen.position.lengthSq() ? seen.position : t.pos)) : null, mark_to_man: P.map((p) => D(p.pos, h)), thing_to_place: t && D(t.pos, spawn), gaps: Object.values(g.sys.gaps || {}).flatMap((x) => Object.entries(x || {}).map((q) => q.join(' '))).filter((x) => x.includes(goal)).slice(0, 2) };
    }, [m, stage, goal, thing]); console.log('THING', m, goal, JSON.stringify(got));
    await page.addStyleTag({ content: '#hud, .hud, [id*=hud], [class*=dialog], [class*=card] { visibility: hidden !important; }' }); await page.screenshot({ path: path.join(OUT, `${m}.jpg`), type: 'jpeg', quality: 88 });
  } catch (e) { console.log('THING', m, 'Error', String(e).slice(0, 300)); await page.screenshot({ path: path.join(OUT, `${m}_error.jpg`), type: 'jpeg', quality: 80 }).catch(() => {}); } await page.close();
}
await b.close(); s.close?.(); console.log('PASSED');
