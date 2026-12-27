// Nobody is set down in the river.  Who comes to the player without a place of his own (a servant stops him, a boy runs up) was made
// beside him: he had just caught the water pot fifty metres out in the stream, and the servant stood there to the shoulders with
// his spear.  He is set on the nearest dry ground now, and waits there; also one whose place is dry, but the spot beside it is not.
// Not for a place that lies in the water itself (Karna at his prayer, the bathers, who hides in the lake), nor for a floor over it.
import * as THREE from 'three';
import { WATER_Y } from './player/moves.js';

export const KNEE = 0.45, ANKLE = 0.12, REACH = 230;          // deeper than this (m) nobody is set down; so far a bank is looked for (m)
const DRY = WATER_Y + 0.05;
// the spots to look at, the nearest first: rings of 16
export function* ringSpots(reach = REACH) { for (let r = 2; r <= reach; r += r < 30 ? 2 : r < 90 ? 4 : 10) for (let k = 0; k < 16; k++) yield [Math.sin(k * Math.PI / 8) * r, Math.cos(k * Math.PI / 8) * r]; }
// the nearest dry spot to (x, z), with dry ground round it, or null; height(x, z): the ground, null where none is known.  Pure, for the check
export function bankNear(height, x, z, reach) {
  const ok = (a, b) => { const h = height(a, b); return h !== null && h !== undefined && h >= DRY; };
  for (const [dx, dz] of ringSpots(reach)) if (ok(x + dx, z + dz) && ok(x + dx * 1.04 + 0.6, z + dz * 1.04) && ok(x + dx - 0.6, z + dz)) return { x: x + dx, z: z + dz };
  return null;
}
// is the ground (or the floor, a ghat's step) under p deeper in the water than the knee?
export const tooDeep = (g, p, deep = KNEE) => { const h = g.ground(p); return h !== null && h !== undefined && h < WATER_Y - deep; };
// p itself, or the nearest dry spot when it lies too deep; nothing is dry within reach: p
export function onDry(g, p, deep = KNEE) {
  if (!tooDeep(g, p, deep) || (g.sys && g.sys.boat && g.sys.boat.on)) return p;
  const v = new THREE.Vector3(), b = bankNear((x, z) => g.world.heightAt(g.sceneOf(v.set(x, 0, z)), false), p.x, p.z); if (!b) return p;
  const at = new THREE.Vector3(b.x, p.y, b.z), free = g.onGround(g.free(at.clone(), 3, 0.5)); return tooDeep(g, free, deep) ? g.onGround(at) : free;
}
// the deepest water on a way (corners in km), in metres
export function fordDeep(g, path) {
  let most = 0; for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 500)); for (let k = 0; k <= n; k++) { const h = g.world.heightAt(g.sceneOf(g.kmToF0({ x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n })), false); if (h !== null && h !== undefined && WATER_Y - h > most) most = WATER_Y - h; } }
  return most;
}
