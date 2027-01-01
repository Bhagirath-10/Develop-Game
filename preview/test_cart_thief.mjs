// The thieves on the moving cart (src/game/cart_thief.js) and the arrows in the dog's mouth (dog_arrows.js), without a browser:
//   node preview/test_cart_thief.mjs
// Who steers left and right has both off in half a minute; who only drives straight on, stands still or leaves the cart is not stuck;
// nothing is counted twice; the arrows go one by one and leave nothing behind.
import * as esbuild from 'esbuild';
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import fs from 'node:fs'; import os from 'node:os';
const HERE = path.dirname(fileURLToPath(import.meta.url)), out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cart')), 'p.mjs');
globalThis.window = globalThis; globalThis.location ??= { search: '', href: 'http://x/' }; globalThis.document ??= { createElement: () => ({ style: {}, getContext: () => null }), addEventListener() {} }; globalThis.addEventListener ??= () => {};
await esbuild.build({ stdin: { contents: "export { CartThief } from './src/game/cart_thief.js'; export { dogArrows } from './src/game/dog_arrows.js'; export { foeKind } from './src/game/player/foe_kind.js'; export { Vector3, Group } from 'three';", resolveDir: HERE }, bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error', loader: { '.txt': 'text', '.glsl': 'text' } });
const { CartThief, dogArrows, foeKind, Vector3, Group } = await import(out); let bad = 0; const say = (n, ok, x) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${n} ${x !== undefined ? JSON.stringify(x) : ''}`); if (!ok) bad++; };
const man = (id) => ({ id, pos: new Vector3(5, 0, 5), obj: new Group(), loaded: true });
function play(drive, S = 120) {
  const on = {}, men = [man('a'), man('b')], car = { pos: new Vector3(), yaw: 0, speed: 0 }, mount = { driving: true, chariot: car }, downs = [], said = [];
  const g = { bus: { on: (k, f) => (on[k] ||= []).push(f), emit: (k, e) => (on[k] || []).forEach((f) => f(e)) }, root: new Group(), hud: { lang: 'en', toast: (t) => said.push(t) }, c: { heroControls: { mount } }, onGround: (p) => p.setY(0), free: (p) => p, acting: null };
  const sys = { g, isProp: () => false, entities: () => men, moveThing: (x, p) => x.pos.copy(p), damage: (x) => { if (x.down) return; x.down = true; downs.push(+t.toFixed(1)); if (downs.length === 2) g.bus.emit('ObjectiveCompleted', { objectiveId: 'shake' }); } };
  const T = new CartThief(sys); let t = 0, held = 0, inside = 0; g.bus.emit('ObjectiveStarted', { def: { id: 'shake', target: 'men', params: { on_cart: true } } });
  for (; t < S && downs.length < 2; t += 0.05) { drive(car, t, mount, T); car.pos.add(new Vector3(Math.sin(car.yaw), 0, Math.cos(car.yaw)).multiplyScalar(car.speed * 0.05)); T.update(0.05); if (Math.round(t * 20) % 7 === 0) T.update(0); if (T.holds) held++;          // (a step without time, as in a pause: his place was no number after it, and he was not drawn)
    const x = T.o && T.o.phase === 'on' && T.o.n; if (x && (!(x.pos.distanceTo(car.pos) <= 1.6) || !x.reins)) inside++;          // (and marked as one who stands on a car, or solid.js sets him down on the road)
  }
  return { downs, said, far: inside, free: !T.holds && men.every((x) => !x.ai && !x.onCart && !x.reins) };
}
const weave = (c, t) => { c.speed = 3; c.yaw += (Math.floor(t / 1.6) % 2 ? -1 : 1) * 0.42 * 0.05; };
let r = play(weave); say('left and right: both are off in 35 s', r.downs.length === 2 && r.downs[1] < 35, r); say('he sits on the cart, and it is free of them afterwards', r.far === 0 && r.free);
r = play((c) => { c.speed = 3; }); say('straight on: they slip off by themselves', r.downs.length === 2 && r.downs[1] < 100, r.downs);
r = play((c) => { c.speed = 0; }, 140); say('the cart stands still: not stuck', r.downs.length === 2, r.downs);
r = play((c, t, m) => { c.speed = 3; if (t > 1) m.driving = false; }); say('he leaves the cart: not stuck', r.downs.length === 2 && r.downs[1] < 40, r.downs);
r = play((c, t) => { c.speed = 3; c.yaw += 0.42 * 0.05; }); say('round in one direction is one swing only', r.said.filter((x) => /Steer (left|right)!$/.test(x)).length <= 4, r.said);
{ const flags = new Map([['ch01_ekalavya.arrows', true]]), counters = new Map(), head = new Group(); head.name = 'head'; const o = new Group(); o.add(head); const n = { animal: { m: [{ o }] } }, g = { flags, runner: { ctx: { counters } } }, seen = () => (n.mouthArrows ? n.mouthArrows.geometry.drawRange.count : 0);
  const all = (dogArrows(g, n), seen()); counters.set('arrows_out', 2); dogArrows(g, n); const some = seen(); flags.set('ch01_ekalavya.arrows', false); dogArrows(g, n);
  say('seven arrows in his mouth, fewer as they are drawn, none at the end', all > 0 && some > 0 && some < all && !head.children.length, { all, some }); }
// (he was called "rider_1": the rules of the fight gave him a horse, and he sat on it beside the cart)
{ const def = JSON.parse(fs.readFileSync(path.join(HERE, '../game/missions/ch01_iron_for_the_smith.json'))), S = def.stages.find((s) => s.objectives.some((o) => o.params && o.params.on_cart)), ids = S.on_enter.filter((a) => a.do === 'spawn_npc').map((a) => [a.id, foeKind(a.npc, a.id, a.group, a.model)]); say('who jumps on the cart comes on foot: his name says no horseman', ids.length === 2 && ids.every((x) => !/rid|horse|cav|chariot|eleph/.test(x[1] || '')) && /rid|horse|cav/.test(foeKind('npc_x_iron_thief', 'rider_1', null, 'townsman_rough') || ''), ids); }
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
