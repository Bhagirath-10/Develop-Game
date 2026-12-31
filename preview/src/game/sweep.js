// A broom and the one who stands in its way: who sweeps before a door swung her broom through the hero's legs for as long as he stood there (12 cm, two
// seconds and more).  A tool so long is no part of her body for solid.js (nor is a guard's spear): it is she who minds it.  While he is within the
// broom's reach she stops and holds it upright at her side; when he has gone on, she sweeps on.
//   waits(n, p, yaw, hero, dt)   n: who sweeps (keeps n.broomK, n.broomT); p, yaw: where she stands, in the hero's frame.  Gives how far she has it up, 0 to 1
//   held(pose, k), upright(orient, k)   the sweep's pose and the broom's directions, so far on the way to the broom held up
import { blend } from './player/body.js';

const AHEAD = 1.75, SIDE = 0.95, MORE = 0.3;          // the broom's head comes 1.1 m before her and 0.5 m to each side; half his width, and a step
const UP = { armR: [0.42, -1, 0.12, 0.22, -0.9, 0.45, 1], armL: [-0.16, -1, 0.02, -0.05, -0.95, 0.25, 1], spine: [0, 0.06, 0] }, STRAIGHT = [[0, 1, 0.02], [0, 0, 1]];
export function inReach(p, yaw, hero, more = 0) {
  const dx = hero.x - p.x, dz = hero.z - p.z; if (Math.abs(dx) > 3 || Math.abs(dz) > 3 || Math.abs(hero.y - p.y) > 1.5) return false;
  const s = Math.sin(yaw), c = Math.cos(yaw), f = dx * s + dz * c; return f > -0.2 - more && f < AHEAD + more && Math.abs(dx * c - dz * s) < SIDE + more;
}
export function waits(n, p, yaw, hero, dt) {
  const k = n.broomK || 0; n.broomT = hero && inReach(p, yaw, hero, k ? MORE : 0) ? 0.7 : Math.max(0, (n.broomT || 0) - dt);
  return (n.broomK = Math.min(1, Math.max(0, k + (n.broomT > 0 ? 5 : -2) * dt)));
}
const soft = (k) => k * k * (3 - 2 * k);
export const held = (pose, k) => (k ? blend(pose, UP, soft(k)) : pose);
export const upright = (o, k) => (k ? o.map((v, i) => v.map((x, j) => x + (STRAIGHT[i][j] - x) * soft(k))) : o);
