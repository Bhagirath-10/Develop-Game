// The ring on the ground round a goal (src/game/marker.js) is never broader than 1.4 m, whatever the size of the place: at 300 m
// its line was 30 m broad and all the ground was gold; and it lies on the ground as it is drawn, not half in it.  No browser.   node preview/test_marker.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'marker_')), out = path.join(dir, 'o.mjs');
await build({ entryPoints: [path.join(HERE, 'src/game/marker.js')], outfile: out, bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], logLevel: 'error', nodePaths: [path.join(HERE, 'node_modules')] });
const { makeMarker, poseMarker, ringOf } = await import(pathToFileURL(out));
// (the game's own updateMarkers, without a world)
globalThis.navigator ??= { webdriver: true }; globalThis.matchMedia ??= () => ({ matches: false }); globalThis.innerWidth ??= 1280; globalThis.innerHeight ??= 720;
const out2 = path.join(dir, 'g.mjs'); await build({ stdin: { contents: "import * as G from './src/game/game.js'; import * as THREE from 'three'; export { G, THREE };", resolveDir: HERE }, outfile: out2, bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], loader: { '.txt': 'text' }, logLevel: 'error' });
const { G: GM, THREE } = await import(pathToFileURL(out2)); fs.rmSync(dir, { recursive: true, force: true });
let n = 0, bad = 0; const ok = (yes, text) => { n++; if (!yes) bad++; console.log(`${yes ? 'ok  ' : 'FAIL'} ${text}`); };
const line = (mesh) => { const p = mesh.geometry.attributes.position, r = []; for (let i = 0; i < p.count; i++) r.push(Math.hypot(p.getX(i), p.getZ(i))); const s = [...new Set(r.map((x) => +x.toFixed(4)))].filter((x) => x > 0.5 && x < 0.9999); return (1 - Math.max(...s)) * mesh.scale.x; };
const m = makeMarker('objective'), a = m.userData.area, sizes = new Set();
for (const f of fs.readdirSync(path.join(HERE, '../game/missions'))) if (f.endsWith('.json')) for (const s of JSON.parse(fs.readFileSync(path.join(HERE, '../game/missions', f), 'utf8')).stages) for (const o of s.objectives) if (o.radius_m) sizes.add(o.radius_m);
let widest = 0, seen = 0; for (const r of [...sizes, 0, 8, 25, 90]) { poseMarker(m, r, 1.5); if (!a.visible) { ok(r > 90, `${r} m: no ring, he stands in a field`); continue; } seen++; for (const x of a.children) widest = Math.max(widest, line(x)); }
ok(seen > 15 && widest > 0.05 && widest <= 1.4, `${seen} sizes with a ring, the broadest line ${widest.toFixed(2)} m`);
// and never a hair either: a flat line of 0.45 m round a place of 30 m was dashes on a phone; a low band of light stands on it
for (const r of [25, 30, 36, 60, 61, 90]) { poseMarker(m, r, 0); const p = a.children[0].geometry.attributes.position; let top = 0; for (let i = 0; i < p.count; i++) top = Math.max(top, p.getY(i)); const w = line(a.children[0]), h = top * a.children[0].scale.y; ok(w >= 0.8 && h > 0.25 && h < 0.8, `${r} m: the line is ${w.toFixed(2)} m broad, its band of light ${h.toFixed(2)} m high`); }
poseMarker(m, 300, 0); poseMarker(m, 4, 0); ok(a.visible && ringOf(4) === 'area', 'the same marker for a small place again: its ring is back');
// no beam and no gem of the goal in a scene's picture (they stood before the king in ch11), the same marker again after it
{
  const C = Object.values(GM).find((x) => typeof x === 'function' && x.prototype && x.prototype.updateMarkers), V = THREE.Vector3;
  const g = Object.assign(Object.create(C.prototype), { hud: { blips: new Map([['o', { kind: 'objective', pos: { x: 0, y: 0 }, radius: 4 }]]) }, markers: new Map(), root: new THREE.Group(), campaign: null, c: {}, state: { pos: new V() }, cine: null,
    world: { heightAt: () => 0 }, hub: { world: { playerPosition: () => ({ x: 0, y: 0 }) } }, blipPos: (b) => b.pos, kmToF0: () => new V(20, 0, 0), onGround: (v) => v, heroF0: () => new V(), sceneOf: (v) => v });
  const shown = () => { g.updateMarkers(1); return [...g.markers.values()].map((m) => m.visible).join(); }; const before = shown(), one = g.markers.get('o'); g.cine = {}; const during = shown(); g.cine = null; const after = shown();
  ok(before === 'true' && during === 'false' && after === 'true' && g.markers.get('o') === one, `the goal's marker: before a scene ${before}, in it ${during}, after it ${after}, the same one`);
}
// it lies on the ground: at the gate of the Pandava camp and at the drain a third of the flat plate was inside the earth, with a straight corner beside the hero.
// The real ground of the land as it is drawn; every triangle of the ring, the fill and the pulse looked at in its middle and at its corners
{
  const { code } = await import('./doc21_world.mjs'), { buildChunk, gridHeight } = await import('./src/land/build.js'), { makeSpec } = await import('./src/land/spec.js'), M = await code(), J = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game/world', f), 'utf8'));
  const L = J('locations.json'), set = Object.fromEntries((L.settlements || J('regions.json').settlements || []).map((s) => [s.id, s])), fn = new M.LandFn(makeSpec(J('regions.json'), L)), chunks = new Map();
  const height = (x, y) => { const i = Math.floor(x), j = Math.floor(y), k = i + ',' + j; if (!chunks.has(k)) chunks.set(k, buildChunk(fn, i, j, 1, 64, 5, true)); return gridHeight(chunks.get(k), x, y); };
  const buried = (mesh, X, Y, mid) => { const g = mesh.geometry, p = g.attributes.position, ix = g.index.array, s = mesh.scale.x; let under = 0, all = 0, worst = 0; const at = (q) => [p.getX(q) * s, p.getY(q) * s, p.getZ(q) * s];
    for (let i = 0; i < ix.length; i += 3) { const T = [at(ix[i]), at(ix[i + 1]), at(ix[i + 2])], c = [0, 1, 2].map((q) => (T[0][q] + T[1][q] + T[2][q]) / 3), area = Math.abs((T[1][0] - T[0][0]) * (T[2][2] - T[0][2]) - (T[2][0] - T[0][0]) * (T[1][2] - T[0][2])); const d = c[1] + 0.07 + mid - height((X + c[0]) / 1000, (Y - c[2]) / 1000); all += area; if (d < 0) under += area; worst = Math.min(worst, d); }
    return [under / all, worst]; };
  let flatMost = 0, most = 0, deep = 0, high = 0; const rows = [];
  for (const [name, X, Y] of [['the drain', 2525, 11355], ['the camp gate', 2506, 11400], ['the reeds', 2485, 11250], ['the forest on the hill', 14100, 15600], ['a field', 5300, 9300]]) for (const r of [4, 12, 30, 60, 90]) {
    const q = makeMarker('objective'), mid = height(X / 1000, Y / 1000), A = q.userData.area, under = (x, z) => height((X + x) / 1000, (Y - z) / 1000) - mid;
    poseMarker(q, r, 1); const f = buried(A.children[0], X, Y, mid)[0]; poseMarker(q, r, 1.2, under); const w = A.children.map((m) => buried(m, X, Y, mid)); flatMost = Math.max(flatMost, f); for (const [u, d] of w) { most = Math.max(most, u); deep = Math.min(deep, d); }
    const p = A.children[0].geometry.attributes.position, s = A.children[0].scale.x; for (let i = 0; i < p.count; i++) if (!(ringOf(r) !== 'area' && p.getY(i) * s - under(p.getX(i) * s, p.getZ(i) * s) > 0.25)) high = Math.max(high, p.getY(i) * s - under(p.getX(i) * s, p.getZ(i) * s));
    rows.push(`${name} ${r} m: flat ${(f * 100).toFixed(0)} %, now ${w.map(([u, d]) => (u * 100).toFixed(0) + ' % / ' + d.toFixed(2)).join(' and ')}`);
  }
  for (const x of rows) console.log('  ' + x);
  ok(flatMost > 0.3 && most < 0.05 && deep > -0.2, `the ring lies on the ground: at most ${(most * 100).toFixed(1)} % of it is in the earth (${deep.toFixed(2)} m), as a flat plate it was up to ${(flatMost * 100).toFixed(0)} %; nowhere more than ${high.toFixed(2)} m over it`);
  // on a floor it stays flat; the ground is asked again when it was made anew, and not in every frame
  const q = makeMarker('objective'); let asked = 0, lift = 0; const under = () => { asked++; return lift; }; poseMarker(q, 12, 0, () => null); ok(q.userData.area.children[0].geometry.attributes.position.getY(5) < 1e-6, 'on a floor of its own it stays flat');
  const q2 = makeMarker('objective'); for (let i = 0; i < 60; i++) poseMarker(q2, 12, i / 60, (x, z) => { asked++; return x || z ? lift : 0; }); const first = asked; lift = 0.5; for (let i = 60; i < 180; i++) poseMarker(q2, 12, i / 60, (x, z) => { asked++; return x || z ? lift : 0; });
  const y = q2.userData.area.children[0].geometry.attributes.position; let top = 0; for (let i = 0; i < y.count; i++) top = Math.max(top, y.getY(i) * 12); ok(first < 320 && asked < 680 && top > 0.49, `asked ${first} times in the first second, ${asked} after three in which the ground came anew; it lies ${top.toFixed(2)} m high then`);
}
console.log(`${bad ? 'FAILED' : 'PASSED'}: ${n - bad} of ${n} checks`); process.exit(bad ? 1 : 0);
