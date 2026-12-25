// They walk away in a file (src/game/walk_away.js, ch18) without a browser: the first in front, the dog last, all looking the way they go;
// they go on while the line is said and after it; who stands in the way steps aside; Bhima is beside the old man for his words
// and goes after the others when the scene is over.      node preview/test_walk_away.mjs
import { build } from 'esbuild';
import { unlinkSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
const HERE = path.dirname(fileURLToPath(import.meta.url)), out = path.join(tmpdir(), `away_${process.pid}.mjs`);
await build({ entryPoints: [path.join(HERE, 'src/game/walk_away.js')], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error' });
const M = await import(pathToFileURL(out)); unlinkSync(out);
let bad = 0; const check = (t, ok, more = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${t}${ok ? '' : ' ' + JSON.stringify(more)}`); };
const V = (x, y, z) => new THREE.Vector3(x, y, z), def = JSON.parse(readFileSync(path.join(HERE, '../game/missions/ch18_the_caravan_from_dwaraka.json'), 'utf8'));
const lines = def.dialogue.find((d) => d.id === 'c_departure').lines, line = lines.find((l) => l.file), stage = def.stages.find((s) => s.id === 'the_departure'), made = stage.on_enter.filter((a) => a.do === 'spawn_npc');
check('everybody of the file is put there by the stage, the dog is the last', line.file.who.every((id) => made.some((a) => a.id === id)) && line.file.who.at(-1) === 'dog' && line.file.who.length === 7);
const npcs = new Map(made.map((a, i) => [a.id, { id: a.id, npcId: a.npc, animalObj: a.id === 'dog' ? {} : null, pos: V(2 + i * 0.4, 0, 1), obj: new THREE.Group(), speed: 0 }]));
const places = { [line.file.from]: V(-50, 0, 2), [line.file.to]: V(-150, 0, -93) }; let hero = V(-60, 0, -7);
npcs.get('kripa').pos.set(-70, 0, -17);
const g = { npcs, cine: {}, location: (id) => places[id], kmToF0: (p) => p.clone(), onGround: (p) => p, sceneOf: (p) => p.clone(), heroF0: () => hero.clone(), free: (p) => p, npcByMission: (id) => npcs.get(id) || [...npcs.values()].find((n) => n.npcId === id), placeNpc: (n, p) => n.pos.copy(p), placeHero: (p) => { hero = p.clone(); } };
const who = line.file.who.map((id) => npcs.get(id)), D = V(-100, 0, -95).normalize(), along = (n) => n.pos.clone().sub(places[line.file.from]).dot(D), off = (p) => Math.abs((p.x + 50) * D.z - (p.z - 2) * D.x);
const run = (s) => { for (let t = 0; t < s; t += 0.05) for (const n of npcs.values()) if (n.ai) n.ai(n, hero, 0.05); };
M.walkAway(g, line); const a0 = who.map(along);
check('one behind the other, each some steps before the next', a0.every((v, i) => !i || (a0[i - 1] - v > 1.5 && a0[i - 1] - v < 2.5)), a0); check('they look the way they go', who.every((n) => Math.abs(Math.sin(n.yaw) - D.x) < 1e-6 && Math.abs(Math.cos(n.yaw) - D.z) < 1e-6));
check('who stands in the way steps aside, the player too', off(npcs.get('kripa').pos) > 1.5 && off(hero) > 1.5, [off(npcs.get('kripa').pos), off(hero)]);
const s = M.awayShot(g), c = s.pos.clone().sub(places[line.file.from]).dot(D); check('the camera is behind the last and above, and looks after them', c < -4 && s.pos.y > 2.5 && s.look.clone().sub(s.pos).dot(D) > 10, [c, s.pos.y]);
{ const r = V(D.z, 0, -D.x), seen = who.map((n) => n.pos.clone().sub(s.pos)).map((v) => Math.atan2(v.dot(r), v.dot(D))).sort((x, y) => x - y); check('none hides behind another: each some degrees beside the next', seen.every((v, i) => !i || v - seen[i - 1] > 0.03), seen); }
run(12); const a1 = who.map(along); check('all go on together, the dog too', a1.every((v, i) => v - a0[i] > 10 && v - a0[i] < 14), a1.map((v, i) => v - a0[i]));
const b = npcs.get('bhima'); M.walkAway(g, lines.find((l) => l.speaker === 'npc_bhima')); check('Bhima is beside the old man for his words', b.pos.distanceTo(hero) < 2.5); const p = b.pos.clone(); run(3); check('he stands while he speaks, the others go on', b.pos.distanceTo(p) < 1e-6 && along(who[0]) > a1[0] + 2);
g.cine = null; run(3); check('after the scene he goes after them', b.pos.distanceTo(p) > 2); run(400); check('they stop at the end of the way', who.every((n) => (n.animalObj ? n.racePace === 0 : n.speed === 0)));
console.log(bad ? `FAILED ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
