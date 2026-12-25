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
const { LaneChase, runSpeed } = await import(pathToFileURL(out).href);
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
// ---- and who runs with no place to go to (params.chase with the task "flee", a defeat goal with must_catch): "Catch the thief!" was
// over after 3 s.  He starts beside the player (2 m), 8 m or 25 m off; the player sees it 0.7 s later.  No goal of this kind is left out:
// its man has the task "flee" as it begins (else he fights, and test_combat has him), and systems.js gives him the run
const SYS = fs.readFileSync(path.join(HERE, 'src/game/systems.js'), 'utf8'); check('systems.js gives both kinds this run', /'must_catch'\) === true\) for .*task === 'flee'.*chasedFor = .*firstStart/.test(SYS) && /isChase\(d\) && !goal\).*chasedFor/.test(SYS) && /runSpeed\(n\.chasedFor/.test(SYS));
const after = (speed, gap, late = 0.7) => { const c = { t: 0 }; let t = 0, most = gap; for (; t < 120; t += 0.05) { gap += (gap < 60 ? runSpeed(c, gap, 0.05) : 0) * 0.05 - (t > late ? speed * 0.05 : 0); most = Math.max(most, gap); if (gap <= 2.5 && t > 1) break; } return { t, most }; };
const free = []; for (const f of fs.readdirSync(path.join(HERE, '../game/missions')).filter((x) => x.endsWith('.json')).sort()) { const def = J('missions/' + f), task = new Map(); for (const s of def.stages) { for (const a of s.on_enter || []) { if (a.do === 'spawn_npc') task.set(a.id, { npc: a.npc, task: a.task || null }); if (a.do === 'set_npc_task' && task.has(a.id)) task.get(a.id).task = a.task; }
  for (const d of s.objectives || []) { const p = d.params || {}, kind = d.type === 'defeat' && p.must_catch ? 'defeat' : d.type === 'follow' && p.chase === true && !d.location ? 'follow' : null; if (!kind) continue; if ([...task].some(([id, x]) => (id === d.target || 'obj_' + id === d.target || x.npc === d.target) && x.task === 'flee')) free.push(`${def.id}/${s.id}`); } } }
check('there are such goals', free.length >= 8, free.join(', '));
for (const gap of [2, 8, 25]) { const a = after(6.6, gap), b = after(4.17, gap), w = after(1.4, gap); check(`${gap} m off as it begins: a sprint has him after 9 to 30 s, a jog after 15 to 45 s, he is never over 62 m off, who walks has him not in a minute`, a.t >= 9 && a.t <= 30 && b.t >= 15 && b.t <= 45 && b.most < 62 && w.t > 60, `sprint ${a.t.toFixed(1)} s, jog ${b.t.toFixed(1)} s, walk ${w.t.toFixed(0)} s, farthest ${w.most.toFixed(0)} m`); }
console.log(bad ? `FAILED: ${bad} of ${n} checks` : `PASSED: ${n} checks of the chases`); process.exit(bad ? 1 : 0);
