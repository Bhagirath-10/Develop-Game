// A place looked at from above (src/game/lookout.js), without a browser: never a picture before the houses there stand, only
// the name when they do not come; a tap or a key ends it; he and his view are put back exactly; after 6 seconds at
// most, whatever happens, it is over; the mark counts once, at the end; a mission that is started again in the middle leaves nothing behind.     node preview/test_lookout.mjs
import * as esbuild from 'esbuild';
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import fs from 'node:fs'; import os from 'node:os';
const HERE = path.dirname(fileURLToPath(import.meta.url)), out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lookout')), 'l.mjs');
globalThis.window = globalThis; globalThis.location ??= { search: '', href: 'http://x/' }; globalThis.document ??= { createElement: () => ({ style: {} }), addEventListener() {}, body: { classList: { toggle() {} } } }; let press = null; globalThis.addEventListener = (n, f) => { if (n === 'pointerdown') press = f; };
await esbuild.build({ stdin: { contents: "export { Lookout } from './src/game/lookout.js'; export { Vector3 } from 'three';", resolveDir: HERE }, bundle: true, format: 'esm', platform: 'browser', outfile: out, logLevel: 'error', loader: { '.txt': 'text' } });
const { Lookout, Vector3 } = await import(out); let now = 1000; performance.now = () => now;
let bad = 0; const say = (ok, what, more) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${more !== undefined ? ' ' + JSON.stringify(more) : ''}`); };
// towns: seconds until the houses stand (Infinity: never)
async function play({ towns = 1, act = null, S = 25, step = 50, robot = 0 }) {
  const root = new Vector3(5, 0, 5), hero = new Vector3(10, 20, 30), log = { shown: 0, meadow: 0, counted: 0, cams: [], ends: null, names: 0 }, t0 = now; let dark = false;
  const g = { cine: null, state: { pos: hero.clone().add(root), speed: 3, camYaw: 1, camPitch: 0.2, camDist: 4 }, runner: { ctx: {} }, fadeEl: { classList: { toggle: (_, on) => { dark = on; } } }, hub: { log() {} }, hud: { letterboxOn() {}, toast: () => { log.names++; } }, text: (t) => t.en, locs: new Map([['loc_a', { name: { en: 'A' } }]]),
    location: () => ({ x: 1, y: 0 }), kmToF0: (p) => new Vector3(p.x * 1000, 0, -p.y * 1000), f0ToKm: (v) => ({ x: v.x / 1000, y: -v.z / 1000 }), heroF0: () => g.state.pos.clone().sub(root), sceneOf: (v) => v.clone().add(root), ground: () => 4, sys: {},
    world: { land: { ready: async () => {}, towns: { there: () => (now - t0) / 1000 > towns } } } };
  const L = new Lookout({ g }); g.sys.view = L; const was = g.state.pos.clone(); L.show('loc_a', 2, () => { log.counted++; });
  for (let t = 0; t < S; t += step / 1000) {
    now += step; await null; await null; await null;
    if (L.on) { g.state.pos.x += 0.3; g.state.camYaw += 0.1; L.update(robot || step / 1000); if (act) act(L, t, g); }          // (a wind pushes him, a finger turns the view)
    const c = g.camOverride && g.camOverride(); if (c && !dark) { log.shown += step / 1000; log.cams.push(c.pos.clone()); if (!((now - t0) / 1000 > towns)) log.meadow++; }
    if (!L.on && log.ends === null) { log.ends = +t.toFixed(2); log.free = !g.camOverride && !dark; log.back = log.free && g.state.pos.distanceTo(was) < 1e-6 && g.state.camYaw === 1 && g.state.camPitch === 0.2 && g.state.camDist === 4; }
  }
  log.shown = +log.shown.toFixed(2); return log;
}
const a = await play({}); say(a.shown > 2.3 && !a.meadow && a.counted === 1 && a.back && a.names === 1, 'the place is shown, he is back as he was, the mark counts once', { shown: a.shown, ends: a.ends });
say(a.cams.every((p) => p.y > 20 && p.distanceTo(new Vector3(1005, 6, 5)) < 90), 'the camera is over the roofs, near the place'); 
const b = await play({ towns: 2 }); say(b.shown > 1.8 && b.ends <= 6 && !b.meadow && b.counted === 1 && b.back, 'houses that come late: dark until they stand', { shown: b.shown, ends: b.ends });
const c = await play({ towns: Infinity }); say(c.shown === 0 && c.names === 1 && c.counted === 1 && c.back && c.ends <= 4.5, 'houses that never come: only the name, never a meadow', { ends: c.ends });
const s = await play({ towns: 1, step: 900, S: 60 }); say(s.counted === 1 && s.back && s.ends <= 7, 'one picture a second: over after 6 s all the same', { ends: s.ends });
const r = await play({ robot: 1, step: 20 }); say(r.counted === 1 && r.back && r.ends < 0.5, 'the robot, a second of the story in a fiftieth of one: over at once', { ends: r.ends });
const x = await play({ act: (L, t) => { if (t > 2) L.sys.g.ground = L.go = () => { throw new Error('x'); }; } }); say(x.counted === 1 && x.free && x.ends < 6, 'a fault inside: over at once, the mark counts', { ends: x.ends });
const d = await play({ act: (L) => { if (L.on && L.on.phase === 'look' && L.on.t > 0.6) press({ target: null }); } }); say(d.shown < 1 && d.shown > 0.4 && d.counted === 1 && d.back, 'a tap ends the look', { shown: d.shown });
const e = await play({ act: (L) => { if (L.on && L.on.phase === 'look' && L.on.t > 0.6) L.key({ code: 'KeyE' }); } }); say(e.shown < 1 && e.counted === 1 && e.back, 'a key ends it too', { shown: e.shown });
const f = await play({ act: (L, t, g) => { if (t > 3 && t < 3.05) g.runner.ctx = {}; } }); say(f.counted === 0 && f.free, 'the mission started again in the middle: the camera is free (he stands where the story put him), the mark is still there', { ends: f.ends });
// every place that is looked at is a place, with a name, one for each mark
const M = path.join(HERE, '../game/missions'), locs = new Map(JSON.parse(fs.readFileSync(path.join(HERE, '../game/world/locations.json'), 'utf8')).locations.map((l) => [l.id, l])); let n = 0; const wrong = [];
for (const file of fs.readdirSync(M)) for (const s of JSON.parse(fs.readFileSync(path.join(M, file), 'utf8')).stages || []) for (const o of s.objectives || []) { const v = o.params && o.params.observe; if (!Array.isArray(v)) continue; n++; if (o.type !== 'collect' || (o.count || v.length) !== v.length || v.some((id) => !locs.has(id) || !locs.get(id).name)) wrong.push(`${file} ${o.id}`); }
say(n > 0 && !wrong.length, 'every mark has its place', { goals: n, wrong });
console.log(bad ? 'FAILED' : 'PASSED'); process.exit(bad ? 1 : 0);
