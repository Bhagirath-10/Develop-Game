// The air of a mission (set_weather, src/render/weather.js): the haze of a dust storm is there in its stage and is gone
// after a win, a fail, a retry from another place, a load and when the mission is left; it rises and falls softly; the
// numbers it lays over a time of the day; which missions show one.
//   node test_weather.mjs
import { build } from 'esbuild';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { AIR, Air, airOver } from './src/render/weather.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)), dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'weather_')), out = path.join(dir, 'o.mjs');
await build({ stdin: { contents: "export { Bus, MissionRunner } from './src/game/mission.js'; export { cpToJson, cpFromJson } from './src/ui/saves.js';", resolveDir: HERE }, outfile: out, bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], logLevel: 'error' });
const { Bus, MissionRunner, cpToJson, cpFromJson } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
let n = 0, bad = 0; const ok = (yes, text) => { n++; if (!yes) bad++; console.log(`${yes ? 'ok  ' : 'FAIL'} ${text}`); };
const none = () => {};
const wait = (id, s) => ({ id, type: 'wait', hud: { en: id }, params: { seconds: s } }), storm = (value) => ({ do: 'set_weather', value });
const DEF = { id: 'm', title: { en: 'm' }, start_stage: 'one', retry: { from: 'checkpoint', skip_after_fails: 0 }, stages: [
  { id: 'one', checkpoint: true, on_enter: [], objectives: [wait('a', 2)], next: 'dust' },
  { id: 'dust', checkpoint: true, on_enter: [storm('dust_storm')], objectives: [wait('b', 5)], fail: [{ id: 'late', when: { type: 'flag', flag: 'x', equals: true }, reason: { en: 'late' } }], next: 'far' },
  { id: 'far', checkpoint: true, on_enter: [storm('storm_far')], objectives: [wait('c', 3)], next: 'on' }, { id: 'on', checkpoint: true, on_enter: [], objectives: [wait('d', 3)], next: 'clear' },
  { id: 'clear', on_enter: [storm('clear')], objectives: [wait('e', 2)], next: 'last' }, { id: 'last', on_enter: [storm('dust_storm')], objectives: [wait('f', 2)], next: 'pass' }] };
function run() {
  const W = { air: 'nothing said' };
  const hub = { bus: new Bus(), flags: new Map(), hud: new Proxy({}, { get: () => none }), log: none, lookup: () => null, progress: { chapter: 1, dharma: 0, standing: {}, skill: {}, xp: 0, level: 1, grade: 'padati', kingsMen: 0 },
    clock: { hour: 9, day: 1, setHour: none, setMoon: none, setAir: (a) => { W.air = a; } }, inventory: { count: () => 0, give: none, take: none, nishka: () => 0, addNishka: none },
    world: { heroId: 'p_sainik', playerPosition: () => ({ x: 0, y: 0 }), resolveLocation: () => null, position: () => null, spawnProp: none, despawn: none },
    npcs: { spawn: none, setTask: none, position: () => null, isDead: () => false, wasHurtByPlayer: () => false, exists: () => false, despawn: none } };
  W.R = new MissionRunner(hub, { m: DEF }); W.tick = (s) => { for (let t = 0; t < s - 1e-9; t += 0.1) W.R.tick(0.1); }; W.to = (id) => { for (let i = 0; i < 400 && W.R.ctx && W.R.ctx.stageId !== id; i++) W.R.tick(0.1); W.tick(0.3); }; W.R.start('m'); W.tick(0.2); return W;
}
{ const W = run(); ok(W.air === null, 'a mission begins in clear air'); W.to('dust'); ok(W.air === 'dust_storm', 'the storm comes with its stage');
  W.to('far'); ok(W.air === 'storm_far', 'another air takes its place'); W.to('on'); ok(W.air === 'storm_far', 'it stays until the mission says clear'); W.to('clear'); ok(W.air === null, 'clear: the air is clear');
  W.to('last'); ok(W.air === 'dust_storm', 'a storm in the last stage'); W.tick(40); ok(W.R.state === 'idle' && W.R.lastResult.passed && W.air === null, 'won in the storm: the air is clear again'); }
{ const W = run(); W.to('dust'); W.R.ctx.setFlag('x', true); W.tick(0.5); ok(W.R.state === 'failed', 'lost in the storm'); W.R.ctx.hub.flags.set('x', false); W.R.retry(); W.tick(0.5); ok(W.R.ctx.stageId === 'dust' && W.air === 'dust_storm', 'tried again: the storm is there again'); }
{ const W = run(); W.to('dust'); W.R.endMission(false); ok(W.air === null, 'left in the storm: the air is clear again'); }
{ const W = run(); W.to('on'); const kept = cpToJson(W.R.cp || W.R.ctx.takeCheckpoint('on')), V = run(); V.R.ctx.restoreCheckpoint(cpFromJson(kept)); ok(kept.air === 'storm_far' && V.air === 'storm_far', 'a save in the far storm: loaded, it is there'); delete kept.air; V.R.ctx.restoreCheckpoint(cpFromJson(kept)); ok(V.air === null, 'an old save without the word: clear air'); }
{ const A = new Air(); A.set('dust_storm'); let s = 0; while (A.tick(0.05)) s += 0.05; ok(A.k === 1 && s > 2.5 && s < 3.5, `the storm rises in ${s.toFixed(1)} s`); A.set(null); A.tick(0.05); ok(A.name === 'dust_storm' && A.k < 1, 'and falls as softly'); A.set('storm_far'); for (let i = 0; i < 200; i++) A.tick(0.05); ok(A.name === 'storm_far' && A.k === 1, 'from one air to another by way of the clear one'); A.set(null, true); ok(A.k === 0 && A.name === null && !A.tick(0.05), 'at once when another story begins'); A.set('smoke'); ok(!A.tick(0.05), 'an air that is not shown changes nothing'); }
{ const T = { fog: [0.72, 0.7, 0.66], fogD: 0.0006, skyHaze: 0.3, glow: 0.6, sunI: 5, exposure: 0.8 }, was = JSON.stringify(T), D = airOver(T, 'dust_storm', 1), seen = (m) => Math.exp(-D.fogD * m);
  ok(airOver(T, null, 1) === T && airOver(T, 'dust_storm', 0) === T && JSON.stringify(T) === was, 'without a storm the light of the day is the very same');
  ok(seen(15) > 0.7 && seen(60) < 0.4 && seen(200) < 0.06, `in the storm he sees ${Math.round(seen(15) * 100)} % at 15 m, ${Math.round(seen(60) * 100)} % at 60 m, ${Math.round(seen(200) * 100)} % at 200 m`);
  ok(Object.keys(AIR).every((a) => { const N = airOver({ ...T, fog: [0.04, 0.08, 0.16] }, a, 1); return Math.max(...N.fog) < 0.25; }), 'by night no haze shines'); }
{ const D = path.join(HERE, '../game/missions'), use = {}; let all = 0;
  for (const f of fs.readdirSync(D)) if (f.endsWith('.json')) JSON.stringify(JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')), (k, v) => { if (v && v.do === 'set_weather') { all++; if (AIR[v.value]) (use[v.value] = use[v.value] || new Set()).add(f.slice(0, -5)); } return v; });
  ok(Object.keys(AIR).every((a) => use[a]), `of ${all} words about the weather these are shown: ${Object.entries(use).map(([a, s]) => `${a} in ${[...s].join(', ')}`).join('; ')}`); }
console.log(bad ? `FAILED: ${bad} of ${n}` : `PASSED: ${n}`); process.exit(bad ? 1 : 0);
