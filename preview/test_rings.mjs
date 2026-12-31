// The rings (src/game/rings.js: sparks to beat out, horses that shy) played by made-up players, without a browser: who runs
// at 3.6 m/s and looks up after 0.7 s wins at once; a slow one wins by the third try at least two times of three, since each lost
// try gives more time.     node preview/test_rings.mjs
import * as esbuild from 'esbuild';
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import fs from 'node:fs'; import os from 'node:os';
const HERE = path.dirname(fileURLToPath(import.meta.url)), out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rings')), 'r.mjs');
globalThis.window = globalThis; globalThis.location ??= { search: '', href: 'http://x/' }; globalThis.document ??= { createElement: () => ({ style: {}, getContext: () => null }), addEventListener() {} }; globalThis.addEventListener ??= () => {};
await esbuild.build({ stdin: { contents: "export { Rings } from './src/game/rings.js'; export { Vector3 } from 'three';", resolveDir: HERE }, bundle: true, format: 'esm', platform: 'browser', outfile: out, logLevel: 'error', loader: { '.txt': 'text' } });
const { Rings, Vector3 } = await import(out), GAMES = 600, dt = 1 / 20;
const mission = (id) => JSON.parse(fs.readFileSync(path.join(HERE, `../game/missions/${id}.json`), 'utf8'));
const find = (d, key) => { for (const s of d.stages) for (const o of s.objectives) if (o.params && o.params[key]) return { s, o }; };
// one try of an objective with rings; true = not lost
function play(o, who, lost) {
  const hero = new Vector3(), flags = {}, secs = o.time_limit_s || o.params.seconds || 60;
  const g = { bus: { on() {} }, hud: { lang: 'en', toast() {} }, root: { add() {} }, c: {}, heroF0: () => hero.clone(), kmToF0: () => new Vector3(), onGround: (p) => p, free: (p) => p, runner: { log: { failsAt: () => lost } } };
  const sys = { g, entities: () => [], ctx: { def: { id: 'x' }, checkpointStage: 's', resolveLocation: () => null, setFlag: (f) => { flags[f] = true; } } }, R = new Rings(sys);
  R.make = (kind) => ({ userData: { kind, ring: { material: { color: { setHex() {} } } } }, position: new Vector3(), visible: true }); R.begin(o); let key = null, wait = 0, n = 0;
  for (let t = 0; t < secs; t += dt) {
    const goal = R.goal(); if (goal) { if (goal.key !== key) { key = goal.key; n++; wait = (n % 4 ? who.late : who.late + 1.5) + (Math.random() < who.miss ? 1.5 : 0); } wait -= dt; const w = goal.clone().sub(hero), m = w.length(); if (wait <= 0 && m > 0.6) hero.addScaledVector(w, Math.min(who.speed * dt, m) / m); }
    R.update(dt); const p = o.params; if (flags[(p.sparks && p.sparks.lost_flag) || p.bolt_flag]) return false;
  }
  return true;
}
let bad = 0; const quick = { speed: 3.6, late: 0.7, miss: 0 }, slow = { speed: 2.8, late: 1.2, miss: 0.15 };
for (const [id, key] of [['ch06_picket_at_the_fire', 'sparks'], ['ch18_end_the_barley_wall', 'sparks'], ['ch05_karna_at_the_bow', 'horses_spook']]) {
  const { s, o } = find(mission(id), key), row = (who) => { let left = 1; return [0, 1, 2].map((k) => { let w = 0; for (let i = 0; i < GAMES; i++) w += play(o, who, k); left *= 1 - w / GAMES; return { won: Math.round(100 * w / GAMES), by: Math.round(100 - 100 * left) }; }); };
  const q = row(quick), z = row(slow), ok = q[0].won >= 75 && z[2].by >= 67; if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${id} ${s.id}: quick player wins the first try ${q[0].won} %; slow player ${z.map((x, i) => `try ${i + 1}: ${x.won} %`).join(', ')}, by the third ${z[2].by} %`);
}
// the goal begins while he is still where the last stage ended, then he is set down at its place: the sparks fall there, not where he was (The Barley Wall)
{ const { o } = find(mission('ch18_end_the_barley_wall'), 'sparks'), hero = new Vector3(190, 0, 0), g = { bus: { on() {} }, hud: { lang: 'en', toast() {} }, root: { add() {} }, c: {}, heroF0: () => hero.clone(), kmToF0: () => new Vector3(), onGround: (p) => p, free: (p) => p, runner: null }, R = new Rings({ g, entities: () => [], ctx: { def: { id: 'x' }, resolveLocation: () => ({ x: 0, y: 0 }), setFlag() {} } });
  R.make = (kind) => ({ userData: { kind, ring: { material: { color: { setHex() {} } } } }, position: new Vector3(), visible: true }); R.begin(o); hero.set(10, 0, 5); for (let i = 0; i < 60; i++) R.update(dt); const p = R.goal(), ok = !!p && Math.hypot(p.x, p.z) < 14; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} the first spark falls ${p ? Math.round(Math.hypot(p.x, p.z)) : '?'} m from the place of the goal`); }
console.log(bad ? 'FAILED' : 'PASSED'); process.exit(bad ? 1 : 0);
