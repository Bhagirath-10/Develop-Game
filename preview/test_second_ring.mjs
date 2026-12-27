// Where the people of a mission stand round their place (game.js slotFor, game/second_ring.js): the first three as ever, to the centimetre;
// the 4th no longer in the 1st but in the gaps of the same ring, the 7th on a wider one; not through a wall, not up on a step, not in the
// hero.  Whoever finds his place free gets it, whatever the others do.  (Every scene of every mission: test_scene_apart.mjs.)
//   node test_second_ring.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'ring_')), out = path.join(dir, 'o.mjs');
for (const [k, v] of Object.entries({ window: globalThis, matchMedia: () => ({ matches: false, addEventListener() {} }), location: { search: '', href: 'http://x/' }, localStorage: { getItem: () => null, setItem() {} }, addEventListener() {}, document: { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {} } })) if (globalThis[k] === undefined) globalThis[k] = v;
await build({ stdin: { contents: "export { Game } from './game.js'; export * as THREE from 'three';", resolveDir: path.join(HERE, 'src/game') }, outfile: out, bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], logLevel: 'error' });
const { Game, THREE } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${extra === undefined ? '' : ' ' + JSON.stringify(extra)}`); };
const V = (x, z) => new THREE.Vector3(x, 0, z), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), r2 = (n) => Math.round(n * 100) / 100, AT = V(100, 50);
const today = (i) => { const a = i * 2.1 + 0.7; return V(AT.x + Math.sin(a) * 2.2, AT.z + Math.cos(a) * 2.2); };           // (the ring as it always was)
function world(more = {}) {
  const G = Object.assign(Object.create(Game.prototype), { npcs: new Map(), slots: new Map(), locs: new Map([['here', { id: 'here' }]]), rangeDir: null, places: null, heroF0: () => V(-900, 0), locF0: () => AT.clone(), onGround: (v) => v, spot: (v) => v, ground: () => 5, world: { heightAt: () => 5 }, sceneOf: (v) => v, kmToF0: (k) => V((k.x - 8) * 1000, (9 - k.y) * 1000) }, more);
  let k = 0; G.put = (o = {}) => { const p = G.slotFor({ location: 'here', model: '' }), id = 'e' + ++k; G.npcs.set(id, { id, pos: p.clone(), ...o }); return p; }; return G;
}
const least = (L) => { let m = Infinity; L.forEach((a, i) => L.slice(i + 1).forEach((b) => { m = Math.min(m, flat(a, b)); })); return r2(m); }, out_ = (p) => r2(flat(p, AT));

{ const G = world(), L = Array.from({ length: 20 }, () => G.put());
  say('the first three stand where they always stood, to the centimetre', [0, 1, 2].every((i) => flat(L[i], today(i)) < 0.01));
  say('the 4th to the 6th stand on the same ring, 2 m from everybody', L.slice(3, 6).every((p) => Math.abs(out_(p) - 2.2) < 0.02) && least(L.slice(0, 6)) > 2, { out: L.slice(3, 6).map(out_), nearest: least(L.slice(0, 6)) });
  say('the 7th to the 18th on the next ring, the rest on the one after it, nobody nearer than 1.2 m', L.slice(6, 18).every((p) => Math.abs(out_(p) - 3.6) < 0.02) && L.slice(18).every((p) => Math.abs(out_(p) - 5) < 0.02) && least(L) >= 1.2, { nearest: least(L) }); }
{ const G = world(); for (let i = 0; i < 3; i++) G.put(); G.npcs.delete('e1'); const p = G.put(); say('the 4th gets the place of the 1st when he has gone, as ever', flat(p, today(3)) < 0.01); }
{ const G = world(); for (let i = 0; i < 3; i++) G.put(); G.npcs.get('e1').gone = true; say('one who is not to be seen any more is in nobody\'s way', flat(G.put(), today(3)) < 0.01); }
{ const G = world(); G.npcs.set('on_his_way', { id: 'on_his_way', pos: V(140, 50), task: 'walk_to', taskArgs: { x_km: 8 + today(0).x / 1000, y_km: 9 - today(0).z / 1000 } }); const p = G.put(); say('a place somebody is walking to is taken', flat(p, today(0)) > 1.2, { from_it: r2(flat(p, today(0))) }); }
{ const first = world(); for (let i = 0; i < 3; i++) first.put(); const gap = first.put(), G = world({ heroF0: () => gap }); for (let i = 0; i < 3; i++) G.put(); const p = G.put(); say('nobody is set into the hero', flat(p, gap) >= 1.2, { from_him: r2(flat(p, gap)) }); }
{ // a wall 1 m to the east of the place: whoever has to give way stays on this side of it
  const G = world({ sys: { ways: { clear: (a, b) => b.x < AT.x + 1 } } }), L = Array.from({ length: 8 }, () => G.put()); say('nobody gives way through a wall', L.every((p, i) => p.x < AT.x + 1 || flat(p, today(i)) < 0.01) && least(L) >= 1.2, { nearest: least(L) }); }
{ const G = world({ onGround: (v) => { v.y = flat(v, AT) > 3 ? 1 : 0; return v; } }), L = Array.from({ length: 7 }, () => G.put()); say('nobody gives way onto a step a metre higher; with no room left he stands where he stood before', L.every((p) => p.y === 0) && flat(L[6], today(6)) < 0.01); }
{ const G = world({ spot: (v) => (flat(v, AT) > 2.5 ? V(v.x + 9, v.z) : v) }), L = Array.from({ length: 7 }, () => G.put()); say('nobody is sent off to another place because his own is full', L.every((p) => out_(p) < 2.3)); }
console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
