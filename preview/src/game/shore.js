// Where the hero is set down beside water: at a scene's start (systems.js startAt) and when he steps out of his boat
// (boat.js).  ground(p): the ground's height under p or null.  The same line as for a town's things (land/towns.js DRY_H).
import { WATER_Y } from './player/moves.js';
import { DRY_H } from '../land/towns.js';
const at = (p, x, z) => p.clone().set(p.x + x, p.y, p.z + z), ANKLE = WATER_Y - 0.1, CLIMB = 0.6;      // CLIMB: metres up a metre of way, about 30 degrees

// A dry and free spot for a scene that starts at `place`, he being meant to stand at `spot`.  A place that is itself in
// the water is meant so (a bath, a ford): the spot stays.  free(p): the nearest free spot for a body.
export function dryStart(ground, free, place, spot) {
  const dry = (p) => { const h = ground(p); return h === null || h === undefined || h >= DRY_H; };
  if (!dry(place) || dry(spot)) return spot;
  for (let r = 1.5; r <= 24; r += 1.5) for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, p = at(spot, Math.cos(a) * r, Math.sin(a) * r); if (!dry(p)) continue; const q = free(p); if (dry(q)) return q; }
  return spot;
}

// Can he walk on from p along dir: 6 m without a step into deep water and without a bank steeper than he walks up?
export function walksOn(ground, p, dir) {
  let h = ground(p); if (h === null || h === undefined || h < ANKLE) return false;
  for (let k = 1; k <= 6; k++) { const q = ground(at(p, dir.x * k, dir.z * k)); if (q === null || q === undefined || q < ANKLE - 0.2 || q - h > CLIMB) return false; h = q; }
  return true;
}

// The first spot ashore from `from` along dir (a flat unit vector), 3 to 22 m on: ankle deep at most, and he can walk on
// from it.  Straight on first, then a little to the sides (a cut bank ahead); null: no such bank here.
export function stepAshore(ground, from, dir) {
  for (const turn of [0, 0.35, -0.35, 0.7, -0.7]) { const c = Math.cos(turn), s = Math.sin(turn), d = at(dir, 0, 0); d.x = dir.x * c - dir.z * s; d.z = dir.x * s + dir.z * c;
    for (let r = 3; r < 22; r += 1.5) { const p = at(from, d.x * r, d.z * r); if (walksOn(ground, p, d)) return p; } }
  return null;
}
