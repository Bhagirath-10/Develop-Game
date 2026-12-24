// The chases through the lanes (params.route, src/game/chase.js), run by the numbers without a browser: how long does the
// one who runs hold out?  A player who sprints or jogs, also with a stumble or two, has him after 15 to 45 s; one who only
// walks loses him (the lost flag, the story goes on).  And the way itself: every place is there, no leg is a jump.
//   node test_chase.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import * as THREE from 'three';

const HERE = path.dirname(fileURLToPath(import.meta.url)), out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'chase-')), 'chase.mjs');
globalThis.location = { search: '' };
await build({ entryPoints: [path.join(HERE, 'src/game/chase.js')], bundle: true, platform: 'node', format: 'esm', loader: { '.txt': 'text' }, outfile: out, logLevel: 'error' });
const { LaneChase } = await import(pathToFileURL(out).href);
const J = (p) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', p), 'utf8')), L = Object.fromEntries(J('world/locations.json').locations.map((l) => [l.id, l]));
let bad = 0, n = 0; const check = (what, ok, more = '') => { n++; if (!ok) bad++; console.log(`${ok ? 'ok   ' : 'FAIL '} ${what}${more ? ': ' + more : ''}`); };
const V = (x, y, z) => new THREE.Vector3(x, y, z), at = (id) => V(L[id].offset_m[0], 0, -L[id].offset_m[1]);

for (const f of fs.readdirSync(path.join(HERE, '../game/missions')).filter((x) => x.endsWith('.json')).sort()) {
  const def = J('missions/' + f);
  for (const s of def.stages) for (const d of s.objectives || []) {
    const p = d.params || {}; if (!Array.isArray(p.route) || !(p.catch_m > 0) || !(p.head_start_m > 0)) continue;
    const ids = [...p.route, ...(p.jars || []), d.location], miss = ids.filter((id) => !L[id] || JSON.stringify(L[id].at) !== JSON.stringify(L[p.route[0]].at)); check(`${def.id} ${s.id}: every place of the way is there`, !miss.length, miss.join(', ')); if (miss.length) continue;
    const legs = p.route.slice(1).map((id, i) => at(id).distanceTo(at(p.route[i]))); check(`${def.id} ${s.id}: the way ends at the objective's place, no leg over 90 m`, at(p.route[p.route.length - 1]).distanceTo(at(d.location)) < 3 && Math.max(...legs) <= 90, `${legs.reduce((a, b) => a + b, 0).toFixed(0)} m in ${legs.length} legs`);
    const gone = (p.people || []).filter((id) => !(s.on_enter || []).some((a) => a.do === 'spawn_npc' && a.id === id)); check(`${def.id} ${s.id}: the people who jump aside are there`, !gone.length, gone.join(', '));
    const run = (speed, stops) => {
      const hero = at(p.route[0]), man = { pos: hero.clone(), lead: {} };
      const g = { locF0: at, heroF0: () => hero.clone(), runner: { ctx: 1 }, state: {}, onGround: (q) => q, free: (q) => q, sceneOf: (q) => q.clone(), root: new THREE.Group(), npcs: new Map(), hud: { lang: 'en', toast() {} } };
      const move = (q, to, m) => { const e = to.clone().sub(q), l = e.length(); if (l > 1e-6) q.addScaledVector(e.divideScalar(l), Math.min(l, m)); };
      const sys = { g, moveThing: (x, q) => x.pos.copy(q), step: (x, q, dt, v) => move(x.pos, q, v * dt), walkTo: (x, q, dt, v) => move(x.pos, q, v * dt) };
      const c = new LaneChase(sys, man, d); let t = 0, far = 0, lost = false;
      for (; t < 120; t += 0.05) {
        c.run(man, 0.05, hero); c.update(0.05); move(hero, c.next(hero), (stops.some(([a, b]) => t > a && t < b) ? 0 : speed) * 0.05); const gap = hero.distanceTo(man.pos);
        far = p.lose_distance_m && gap > p.lose_distance_m ? far + 0.05 : 0; if (far > (p.lost_after_s || 10) || man.pos.distanceTo(at(d.location)) < (d.radius_m || 8)) lost = true; if (gap <= (p.catch_m || 3)) break;
      }
      return { t, lost, along: c.s };
    };
    for (const [who, v, stops] of [['a player who sprints', 6.6, []], ['a player who jogs', 4.17, []], ['a jogger who stumbles twice', 4.17, [[6, 7.5], [15, 16.5]]], ['a sprinter held up twice', 6.6, [[5, 7], [14, 16]]]]) {
      const r = run(v, stops); check(`${def.id} ${s.id}: ${who} catches him after 15 to 45 s`, !r.lost && r.t >= 15 && r.t <= 45, `${r.t.toFixed(1)} s, ${r.along.toFixed(0)} m${r.lost ? ', lost' : ''}`);
    }
    const w = run(1.4, []); check(`${def.id} ${s.id}: one who only walks loses him`, w.lost);
  }
}
console.log(bad ? `FAILED: ${bad} of ${n} checks` : `PASSED: ${n} checks of the chases`); process.exit(bad ? 1 : 0);
