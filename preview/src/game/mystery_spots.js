// Where and when the strange things are (mystery.js, docs/design/18-gta-research.md CU6).  Every spot in world km (x east,
// y north) on a BUILT tile, chosen from the tile layout (pipeline/tile_build.py settlement_plan: Hastinapura's rampart,
// its wells and wall walks, the fields of the plain, the Ganga below the river steps; pipeline/city.py has no temples,
// so none is used) and checked in the running game by test_mystery.mjs (on the ground, not inside a wall, a prop or a
// tree, the lamp on the water).
//   hours  [from, to) in game hours; to < from wraps over midnight
//   see    seen from this far (m) when it is in view and nothing is in the way (the lamp, the deer, the figure)
//   hear   heard from this far (m) (the well, the wheel, the drum)
//   near   found when the hero comes this close (m) (the prints, the well, the wheel, the drum, the ruts)
// Each is found once per save (the flag 'mystery').  None gives anything: no money, no item, no Kirti percent.
export const MYSTERIES = [
  // a clay lamp burning on the Ganga at night, drifting south below the river steps, no boat and no one on the bank
  { id: 'lamp', kind: 'lamp', hours: [20, 4.5], at: [9.7540, 9.3150], to: [9.7560, 9.2850], see: 95, show: 260 },
  // bare footprints in the dust of the street inside the west rampart at morning: they turn and end at the wall
  { id: 'prints', kind: 'prints', hours: [5, 10], at: [8.5195, 9.4460], turn: [8.5195, 9.4290], near: 2.6, show: 90 },
  // the avenue's south well at dawn: a voice recites down in it; at the rim there is no one, and the voice stops
  { id: 'well', kind: 'well', hours: [4.5, 6.6], at: [8.99110, 9.04050], hear: 16, near: 3.2, show: 60 },
  // a white deer in the dawn mist on the north-west fields, on mist mornings only (see mistDay); gone when looked at long
  { id: 'deer', kind: 'deer', hours: [5, 8], at: [8.1500, 9.8800], see: 110, flee: 26, show: 220, mist: true },
  // an old spoked chariot wheel half in the earth by the west road: on windy afternoons it hums
  { id: 'wheel', kind: 'wheel', hours: [12.5, 18], at: [8.3500, 9.5100], hear: 26, near: 4, show: 150 },
  // at dusk someone stands at the inner edge of the west wall walk (seen from the street below), south of the ladder;
  // climb up or come near and no one is there
  { id: 'figure', kind: 'figure', hours: [17, 20.5], at: [8.50970, 9.30000], see: 95, gone: 11, show: 200 },
  // at night a war drum beats out on the empty fields west of the herders' tower; at the spot it stops
  { id: 'drum', kind: 'drum', hours: [19, 23.5], at: [8.3970, 8.9030], hear: 150, near: 9, show: 160 },
  // two chariot wheel ruts leave the south road and end in the middle of a field; by day
  { id: 'ruts', kind: 'ruts', hours: [6.5, 18], from: [9.0780, 8.7520], at: [9.2200, 8.7460], near: 3, show: 170 },
];

// in hours [a, b) (b < a wraps over midnight)
export function inHours(h, [a, b]) { return a < b ? h >= a && h < b : h >= a || h < b; }
// a mist morning: two days in three (the day count of the game clock; a new game starts on day 1, a mist day)
export function mistDay(day) { return ((day | 0) % 3) !== 0; }
// the ids found, from the flag 'mystery' of a game or a save ({ ver: 1, f: { id: the day it was found } })
export function readFound(flag) {
  let j = null; try { j = flag && typeof flag === 'object' ? flag : flag ? JSON.parse(flag) : null; } catch { j = null; }
  const f = j && j.ver === 1 && j.f && typeof j.f === 'object' ? j.f : {};
  return new Set(MYSTERIES.map((d) => d.id).filter((id) => f[id] != null));
}
