// One of the story's people stands before a horse that comes fast: it is reined in, goes on at a trot, he steps aside, and it
// passes him, without a hand on the reins.  Stopped between 0.9 and 1.5 m before him nobody stepped anywhere and it stood for
// good.  The game's own riding and driving (player/mount.js, keepout.js) on an open plain, 60 to 5 pictures a second.
//   node preview/test_reined_in.mjs        (no browser)      OLD=1: the line as it was (must fail)
import { code } from './doc21_world.mjs';
const old = [['game/player/mount.js', 'if (!making && !(reined && blocked === reined)) this.gait = 0;', 'if (!making) this.gait = 0;']];
const V = (M, x = 0, y = 0, z = 0) => new M.THREE.Vector3(x, y, z), LIMIT = 25;
const one = (M, horse, gait, v, off, side, dt) => {
  const pos = V(M), man = V(M, side, 0, off), body = { pos, yaw: 0, speed: v, state: horse ? 'ridden' : 'driven', stamina: 100, H: { o: new M.THREE.Group() }, C: { g: new M.THREE.Group() } };
  const him = { kind: 'mission', ref: { task: 'idle' }, pos: (o) => o.copy(man), setPos: (p) => man.copy(p) };
  const h = { state: { pos: pos.clone(), yaw: 0, speed: 0, blocked: '' }, world: { heightAt: () => 0, tileAt: () => null, toWorldKm: (p) => ({ x: p.x / 1000, y: -p.z / 1000 }) }, floorAt: () => 0, wallAhead: () => null, bumpInto: (p) => (Math.hypot(p.x - man.x, p.z - man.z) < 0.55 ? 'person' : null), actorsNear: (p, r) => (Math.hypot(p.x - man.x, p.z - man.z) <= r ? [him] : []), solidsNear: () => [], treeAt: () => null, say() {}, game: null, moves: { waterDepth: () => 0, swim: false } };
  const m = Object.create(M.Mount.prototype); Object.assign(m, { h, gait, back: 0, tight: 0, heldT: 0, log: [], horse: horse ? body : null, chariot: horse ? null : body, riding: horse, driving: !horse });
  for (let t = 0; t < LIMIT; t += dt) { m.drive(dt, { dir: null, mag: 0, hold: false }); if (pos.z > off + 4) return t; } return null;
};
const run = (M) => { let n = 0; const held = []; let most = 0; for (const horse of [true, false]) for (const [gait, v] of horse ? [[2, 3.6], [3, 6.5], [4, 11]] : [[2, 4]]) for (const fps of [60, 30, 15, 5]) for (let off = horse ? 3 : 5; off < 9; off += 0.23) for (const side of [-0.3, 0, 0.3]) { n++; const t = one(M, horse, gait, v, off, side, 1 / fps); if (t === null) held.push([horse ? 'horse' : 'chariot', gait, fps, +off.toFixed(2), side]); else most = Math.max(most, t); } return { n, held, most }; };
let bad = 0; const say = (what, ok, x) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${JSON.stringify(x)}`); };
const r = run(await code(process.env.OLD ? old : null)); say(`one of the story's people in the way: the horse and the chariot pass him by themselves, ${r.n} starts`, !r.held.length, { held: r.held.length, slowest_s: +r.most.toFixed(1), first: r.held.slice(0, 4) });
if (!process.env.OLD) { const o = run(await code(old)); say('with the line as it was they stand for good', o.held.length > 0, { held: o.held.length, of: o.n, first: o.held.slice(0, 3) }); }
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
