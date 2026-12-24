// A goal on dry land is not done while he still wades or swims before it (game.js wadeRing): the king's fire on the landing in
// the Hiranvati counted twenty metres off, he stood up to his hips in the stream, and the last talk of the mission was held
// there.  The real rule and the real goals, no browser.   node preview/test_wade.mjs
import { code } from './doc21_world.mjs';
let bad = 0; const check = (t, ok, x) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${t}${ok || x === undefined ? '' : ' ' + JSON.stringify(x)}`); if (!ok) bad++; };
const M = await code(), T = M.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
// a stream along x = 8 .. 40 m, 1.1 m deep; a landing round 0,0; the goal's place in the middle of it, or in the stream
const land = (x) => (x > 8 && x < 40 ? 0.65 - 1.1 : 1.25);
const done = ({ type = 'go_to', at, place = 0, radius = 20, seat = null, boat = false }) => {
  const g = Object.create(M.Game.prototype), me = V(at, 0, 0), mv = { depthUnder: () => Math.max(0, 0.65 - land(at)) };
  Object.assign(g, { origin0: { x: 0, y: 0 }, root: { position: V() }, world: { heightAt: (p) => land(p.x) }, sys: { boat: { on: boat ? {} : null } }, c: { heroControls: { moves: mv, mount: { riding: seat === 'horse', driving: seat === 'car' } } } });
  const km = (x) => ({ x: x / 1000, y: 0 }), ctx = { hub: { world: { ring: (p, r) => g.wadeRing(p, r) }, npcs: {}, bus: { on: () => () => {}, emit() {} }, inventory: { count: () => 1 } }, def: {}, doneObjectives: new Set(), positionOf: () => km(place), resolveLocation: () => km(place), playerPosition: () => km(at), playerDistanceTo: () => Math.abs(at - place), playerVehicle: seat };
  const o = new M.OBJECTIVES[type]({ id: 'x', type, location: 'loc_landing', target: type === 'deliver' ? 'item_jar' : undefined, radius_m: radius }, ctx); let met = false; o.met = () => { met = true; }; o.unfetched = () => false; o.onTick(0.1); return met;
};
check('in the stream 18 m before it: not yet', !done({ at: 18 }));
check('at the edge of the landing, out of the water: done', done({ at: 7 }));
check('on dry land on the other side of the stream, within its ring: done, as before', done({ at: 41, radius: 45 }));
check('what he brings is not brought while he stands in the stream', !done({ type: 'deliver', at: 12 }) && done({ type: 'deliver', at: 6 }));
check('a place in the water itself is reached in the water', done({ at: 24, place: 20 }));
check('on a horse, on a car, in a boat: as before', done({ at: 18, seat: 'horse' }) && done({ at: 18, seat: 'car' }) && done({ at: 18, boat: true }));
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
