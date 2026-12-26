// A team in a narrow lane, its nose at the wall, and the thumb pulls back: it comes round, however few pictures a second the
// phone draws.  In a lane of the town it stood for 40 s with a hand's breadth behind it: at 15 pictures a second a step back is
// longer than the 5 cm that were looked at.  The game's own driving (player/mount.js) between two walls without an end: lanes of
// 5 to 14 m, five slants, six pulls, 60 to 5 pictures a second.  No start may hold him for good.
//   node preview/test_held_team.mjs        (no browser)      OLD=1: the lines as they were (must fail)
import { code } from './doc21_world.mjs';
const old = [['game/player/mount.js', 'const reach = Math.max(0.05, dt),', 'const reach = 0.05,'], ['game/player/mount.js', ': goes(this.sideTo) ? this.sideTo : roundFree(', ': roundFree(']];
const M = await code(process.env.OLD ? old : null), V = (x = 0, y = 0, z = 0) => new M.THREE.Vector3(x, y, z), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), LIMIT = 45;
const run = (lane, yaw, dt, a) => {          // the walls at z = 0, before him, and z = -lane; the seconds until he has come round or is 8 m away, null: held
  const wallAhead = (p, d, L) => { for (const [z, n] of [[0, -1], [-lane, 1]]) { if (Math.abs(d.z) < 1e-9) continue; const t = (z - p.z) / d.z; if (t >= 0 && t <= L) return V(0, 0, n); } return null; };
  const pos = V(0, 0, -lane / 2), body = { pos, yaw, speed: 0, state: 'driven', stamina: 100, H: { o: new M.THREE.Group() }, C: { g: new M.THREE.Group() } };
  const h = { state: { pos: pos.clone(), yaw, speed: 0, blocked: '' }, world: { heightAt: () => 0, tileAt: () => null, toWorldKm: (p) => ({ x: p.x / 1000, y: -p.z / 1000 }) }, floorAt: () => 0, wallAhead, bumpInto: () => null, actorsNear: () => [], solidsNear: () => [], treeAt: () => null, say() {}, game: null, moves: { waterDepth: () => 0, swim: false } };
  const m = Object.create(M.Mount.prototype); Object.assign(m, { h, gait: 1, back: 0, tight: 0, heldT: 0, log: [], chariot: body, riding: false, driving: true });
  const pull = (d, s, till) => { for (let t = 0; t < s; t += dt) { m.drive(dt, { dir: d, mag: 1, hold: true }); if (till && till()) return t; } return null; };
  pull(V(0, 0, 1), 12); const at = pos.clone(), d = V(0, 0, -1).applyAxisAngle(V(0, 1, 0), a); return pull(d, LIMIT, () => pos.distanceTo(at) > 8 || Math.abs(wrap(body.yaw - Math.atan2(d.x, d.z))) < 0.3);
};
let bad = 0; for (const fps of [60, 30, 15, 5]) for (const [name, a] of [['straight back', 0], ['nearly straight back', 0.09], ['back and left', 0.6], ['back and right', -0.6], ['left', Math.PI / 2], ['right', -Math.PI / 2]]) {
  let n = 0, most = 0, where = null; const held = []; for (let k = 50; k < 140; k += 1) for (const yaw of [-0.5, -0.25, 0, 0.25, 0.5]) { n++; const t = run(k / 10, yaw, 1 / fps, a); if (t === null) held.push(k / 10); else if (t > most) { most = t; where = k / 10; } }
  if (held.length) bad++; console.log(`${held.length ? 'FAIL' : 'PASS'} ${fps} pictures a second, thumb ${name}: held for good in ${held.length} of ${n}${held.length ? `, lanes of ${Math.min(...held)} to ${Math.max(...held)} m` : ''}; the slowest took ${most.toFixed(1)} s, in a lane of ${where} m`); }
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
