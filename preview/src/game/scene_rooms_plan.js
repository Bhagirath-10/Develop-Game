// The rooms of the story in plan (scene_rooms.js builds them): how wide and deep between the walls, the door on +z, a small door in the back
// wall at x = back, a porch before the front.  Pure numbers, no three.js: the ways of the people (nav_land.js, ways_land.js) and test_places.mjs read them.
export const PLANS = {
  virata_court: { w: 24, d: 17, back: 9, porch: true },
  kings_house: { w: 18, d: 13, porch: true },
  dance_hall: { w: 19, d: 14, back: 6.5, porch: true },
  maya_hall: { w: 34, d: 40, back: -10, door: { x: 0, w: 5, h: 3.8 }, porch: true },
  sadas: { w: 24, d: 16, door: { x: 0, w: 4.6, h: 3.2 } },
  levy_hall: { w: 18, d: 13, door: { x: 0, w: 4, h: 3 } },
  queens_room: { w: 11, d: 9, back: 2.6 },
  sudeshna_room: { w: 12, d: 9.4, back: 2.8 },
  women_hall: { w: 11, d: 8, back: -3 },
  kings_room: { w: 11, d: 9.4, back: 2.7 },
  house_vidura: { w: 10, d: 8.4, back: 2.1 },
  house_lodging: { w: 9.4, d: 8, back: 2.1 },
  house_karna: { w: 10, d: 8.4, back: 2.1 },
  house_shakuni: { w: 10, d: 8.4, back: 2.1 },
  house_kichaka: { w: 11, d: 9, back: 2.1 },
  royal_kitchen: { w: 14, d: 9.4, back: 2.7, door: { x: 0, w: 3.8, h: 2.9 } },
};
// the walls of a room for all who find their way (scene_places.js tells them to the walkers and the radar): boxes round its middle, x and z of
// their middle, half their length along x and z; and the free way through its door
export function wallsOfRoom(o) {
  const t = 0.18, W = o.w / 2 + t, D = o.d / 2 + t, dx = (o.door && o.door.x) || 0, dw = ((o.door && o.door.w) || 3.2) / 2, out = [[-W, 0, t, D + t], [W, 0, t, D + t]], along = (z, a, b) => { if (b - a > 0.1) out.push([(a + b) / 2, z, (b - a) / 2, t]); };
  along(D, -W, dx - dw); along(D, dx + dw, W); if (o.back === undefined) along(-D, -W, W); else { along(-D, -W, o.back - 0.8); along(-D, o.back + 0.8, W); }
  // the pillars of a porch (scene_rooms.js shell): 2.86 m before the front wall
  if (o.porch) for (let n = Math.max(2, Math.round(o.w / 6)), i = 0; i <= n; i++) { const x = (i / n - 0.5) * (o.w - 0.6); if (Math.abs(x - dx) >= dw) out.push([x, o.d / 2 + 2.86, 0.32, 0.32]); }
  return { walls: out, door: [dx, D, 1.05, 3], R: Math.hypot(W, D) + 3 };
}
