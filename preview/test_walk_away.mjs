// They walk away in a file (src/game/walk_away.js, ch18) without a browser: the first in front, the dog last, all looking the way they go;
// they go on while the line is said and after it; who stands in the way steps aside; Bhima is beside the old man for his words
// and goes after the others when the scene is over.      node preview/test_walk_away.mjs
import { build } from 'esbuild';
import { unlinkSync, readdirSync, readFileSync } from 'node:fs';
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
// the last words: the three friends side by side, looking after those who go, the player's old soldier in the middle; a great choice is a scene
{ const C = await (async () => { const o = path.join(tmpdir(), `camp_${process.pid}.mjs`); await build({ entryPoints: [path.join(HERE, 'src/game/campaign.js')], bundle: true, format: 'esm', platform: 'node', outfile: o, logLevel: 'error' }); const m = await import(pathToFileURL(o)); unlinkSync(o); return m; })();
  const d2 = C.greatTalk(structuredClone(def)), talk = d2.dialogue.find((d) => d.id === M.LAST); check('the last words are a scene with its answers after it', talk.kind === 'cutscene' && talk.choices.length === 3);
  const other = JSON.parse(readFileSync(path.join(HERE, '../game/missions/ch10_the_road_to_exile.json'), 'utf8')); check('the side chosen in ch10 is one too', C.greatTalk(other).dialogue.find((d) => d.id === 'c_choice').kind === 'cutscene');
  // wherever the sun stands: the light on their faces, but not straight into them
  { let ok = true; for (let i = 0; i < 24; i++) { const s = V(Math.sin(i * 0.2618), 0.2, Math.cos(i * 0.2618)), f = V(s.x, 0, s.z).normalize().dot(M.lookOut(V(0.3, 0, -1), s)); if (f < 0.19 || f > 0.91) { ok = false; console.log('  sun', i, f); } } check('the light on their faces, from a little beside', ok); }
  for (const skipped of [false, true]) {
    if (skipped) { g.walking = null; who.forEach((n, i) => { n.ai = null; n.pos.set(2 + i * 0.4, 0, 1); }); } hero = V(0, 0, 0); g.def = d2; g.state = { yaw: 0 }; g.c = { looks: { sunDir: V(-1, 0.12, 0.1) } }; g.free = (p) => p; g.placeHero = (p) => { hero = p.clone(); }; g.npcByMission = (id) => npcs.get(id) || [...npcs.values()].find((n) => n.npcId === id);          // (as the game does: 'p_bhanu' finds nobody, he is npc_p_bhanu)
    g.cine = { conv: M.LAST }; const line3 = talk.lines[0]; M.walkAway(g, line3); const T = g.friends, [b2, v2] = T.who, s2 = M.awayShot(g);
    check(`${skipped ? 'scene skipped: ' : ''}the three stand together`, b2 && v2 && b2.pos.distanceTo(hero) < 1.3 && v2.pos.distanceTo(hero) < 1.3 && b2.pos.distanceTo(v2.pos) > 1.5);
    check(`${skipped ? 'scene skipped: ' : ''}the camera before them, nobody between`, s2.pos.clone().sub(hero).dot(T.dir) > 2.1 && [...npcs.values()].every((n) => T.who.includes(n) || n.gone || n.pos.distanceTo(hero) > 1.5));
    { const part = (p) => 0.24 / (2 * s2.pos.distanceTo(p.clone().setY(1.6)) * Math.tan(s2.fov * Math.PI / 360)), P = [hero, b2.pos, v2.pos].map(part); check(`${skipped ? 'scene skipped: ' : ''}each head is a sixth of the picture's height`, P.every((x) => x > 0.161 && x < 0.21), P); }
    check(`${skipped ? 'scene skipped: ' : ''}nobody's head is over theirs`, !M.behindHeads(hero, T.dir, [...npcs.values()].filter((n) => !T.who.includes(n) && !n.gone).map((n) => n.pos)));
    // who speaks turns his whole body to the other (game.js onLine): the picture turns their faces to us again; while he chooses it steps back, their heads over the answers
    { b2.yaw += 1.6; M.awayShot(g); const v = Math.cos(b2.yaw - Math.atan2(T.dir.x, T.dir.z)); g.bigChoice = {}; let q; for (let i = 0; i < 60; i++) q = M.awayShot(g); g.bigChoice = null; T.low = 0;
      const top = (p) => { const f = q.look.clone().sub(q.pos).normalize(), d = p.clone().setY(1.62).sub(q.pos), up = V(0, 1, 0).addScaledVector(f, -f.y).normalize(); return 0.5 - d.dot(up) / d.dot(f) / (2 * Math.tan(q.fov * Math.PI / 360)); };
      check(`${skipped ? 'scene skipped: ' : ''}faces to us; the answers lie under their heads`, v > 0.9 && [hero, b2.pos, v2.pos].every((p) => top(p) > 0.1 && top(p) < 0.185), [v, top(hero), top(b2.pos)]); }
    // the singer ends the story: they still stand there, the camera goes slowly back from them
    { const c0 = g.cine, t0 = performance.now, at = hero.clone(); let ms = 0; g.cine = { conv: 'c_end_soldier' }; performance.now = () => t0.call(performance) + ms; M.walkAway(g, {}); const near = M.awayShot(g).pos.distanceTo(hero); ms = 20000; const far = M.awayShot(g).pos.distanceTo(hero); performance.now = t0;
      check(`${skipped ? 'scene skipped: ' : ''}the end: the three as they stood, from near slowly further`, hero.distanceTo(at) < 1e-6 && near < 3.2 && far > near + 1 && far < 5, [near, far]); g.friends.cine = g.cine = c0; g.friends.end = false; }
    check(`${skipped ? 'scene skipped: ' : ''}the others are on their way`, who.every((n) => n.pos.distanceTo(V(-50, 0, 2)) > 25), who.map((n) => +n.pos.distanceTo(V(-50, 0, 2)).toFixed(1)));
    const p = b2.pos.clone(); M.walkAway(g, talk.lines[1]); check(`${skipped ? 'scene skipped: ' : ''}nobody jumps at the next line`, b2.pos.distanceTo(p) < 1e-6); } }
// a man right behind one of the three grows out of his head; one between two of them, or far away, or beside, does not
{ const at = V(0, 0, 0), d = V(0, 0, 1), f = (x, z) => M.behindHeads(at, d, [V(x, 0, z)]); check('whose head would be over theirs', f(0, -3) > 0 && f(1.5, -2.5) > 0 && f(-1.5, -2.5) > 0 && f(1.3, -5) < 0.02 && !f(0, -40) && !f(6, -3) && f(0, -3) > f(0, -10), [f(0, -3), f(1.5, -2.5), f(1.3, -5), f(0, -40), f(6, -3)]);
  check('only the scene after the last words is one of theirs', !M.lastWords({ def }, 'c_end_soldier') && M.lastWords({ def, friends: { def } }, 'c_end_soldier') && !M.lastWords({ def, friends: { def: {} } }, 'c_end_soldier') && M.lastWords({ def }, M.LAST));
  // a talk of the same name in another mission is an ordinary scene: on the blind king's road the hero and Vasanti stood in the picture, the three warriors 23 m off
  const DIR = path.join(HERE, '../game/missions'), SRC = path.join(HERE, 'src'), all = readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(path.join(DIR, f), 'utf8')));
  const named = all.filter((m) => (m.dialogue || []).some((d) => d.id === M.LAST)), of = named.filter((m) => M.lastWords({ def: m }, M.LAST)).map((m) => m.id);
  check('the last words are said in one mission only', of.length === 1 && of[0] === def.id, named.map((m) => m.id));
  // every talk, stage and goal the page's code asks for by its name (... === 'c_x'): one mission has it, or it is here with what binds it
  const BOUND = { c_fall: 'Bhishma in the field', c_water: 'who lies on the arrows', c_pillow: 'who lies on the arrows', intro: 'the giver of the mission goes to his place after a Retry, in each' };
  const own = new Map(); for (const m of all) for (const id of [...(m.dialogue || []).map((d) => d.id), ...m.stages.flatMap((s) => [s.id, ...(s.objectives || []).map((o) => o.id)])]) own.set(id, (own.get(id) || new Set()).add(m.id));
  const asked = new Set(); for (const f of readdirSync(SRC, { recursive: true })) if (/\.js$/.test(f)) for (const x of readFileSync(path.join(SRC, f), 'utf8').matchAll(/(?:conversation|\bconv|stageId|objectiveId|\.def\.id) *[!=]== *'(\w+)'|=== *'(c_\w+)'|\bLAST = '(\w+)', LAST_IN = /g)) asked.add(x[1] || x[2] || x[3]);
  const more = [...asked].filter((id) => own.has(id) && own.get(id).size > 1 && id !== M.LAST), open = more.filter((id) => !BOUND[id]), old = Object.keys(BOUND).filter((id) => !more.includes(id));
  check('a name the code asks for is one mission\'s own, or bound', asked.has(M.LAST) && asked.size > 8 && !open.length && !old.length, { open, old, asked: [...asked] }); }
console.log(bad ? `FAILED ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
