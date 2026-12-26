// The light on the face of who speaks, under the open sky by night and under a roof by day.  A fire behind him was brighter than he was, and three
// metres from the camera his face could not be told from the back of his head.  So he gets what a film gives: the light of
// the nearest fire on his cheek, warm, from the side the fire is on; with no fire near, the moon's, cool.  It is no light
// of its own: one sum in the people's own shader (feel_look.js, RIM_LIGHT), within two and a half metres of his face.
import { FACE } from './feel_look.js';

const FIRE_M = 26;                       // how near a fire must be to be the one he is lit by
const LEAST = 0.6, MOST = 1.05;          // how far from the camera's side the light comes (radians): never from the lens itself, never from behind him
const UP = 0.3;                          // a fire's light comes from a little above the eyes, or it would draw a ghost's face
const WARM = [1.0, 0.77, 0.56], MOON = [0.62, 0.76, 1.0], HOW = 3.6, HOW_MOON = 1.6, TOP = 0.085, REACH = 1.4;
// TOP: the brightness this light fills up to (the scene's own, before the film's curve): a face comes to about 52 of 255, whether his skin is dark or
// light, near a fire or under the moon; REACH: it is gone 1.4 m from his face.  (The same sum for everybody made three men at the muster of Matsya shine as if by a flash)
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// from where the light comes: the bearing (x east, z south) of the fire seen from the face, brought round to the side of
// his face that the camera sees; eye: the bearing of the camera
export function sideOf(eye, light) { const d = turn(light - eye), s = d < 0 ? -1 : 1; return eye + s * Math.min(MOST, Math.max(LEAST, Math.abs(d))); }

// at: the face in the scene; eye: the camera; night: 0 to 1; fire: { x, z, d } or null; moon: the direction of the moon
export function lightFace(at, eye, night, fire, moon) {
  if (!at || night <= 0.01) { FACE.at.w = 0; return; }
  const a0 = Math.atan2(eye.x - at.x, eye.z - at.z), near = fire ? 1 - Math.min(1, Math.max(0, (fire.d - FIRE_M * 0.6) / (FIRE_M * 0.4))) : 0, from = near > 0 ? Math.atan2(fire.x - at.x, fire.z - at.z) : Math.atan2(moon.x, moon.z);
  // (the moon before him shows his face already: then this fills only the shadows, and less high)
  const lm = Math.hypot(moon.x, moon.z) || 1, seen = Math.max(0, Math.min(1, (Math.sin(a0) * moon.x + Math.cos(a0) * moon.z) / lm / 0.7)), top = TOP * (1 - 0.3 * seen * seen * (3 - 2 * seen));
  const a = sideOf(a0, from), l = Math.hypot(1, UP), c = (i) => MOON[i] + (WARM[i] - MOON[i]) * near;
  Object.assign(FACE.at, { x: at.x, y: at.y, z: at.z, w: (HOW_MOON + (HOW - HOW_MOON) * near) * night }); Object.assign(FACE.dir, { x: Math.sin(a) / l, y: UP / l, z: Math.cos(a) / l, w: top }); Object.assign(FACE.col, { x: c(0), y: c(1), z: c(2), w: REACH });
}

// By day under a roof (Draupadi in the hall of the dice, black against the white street): the light of the open door or the open side of the
// hall, soft and nearly white; is there none, of the nearest lamp, warm.  In a room of the story the walls give back light already (room > 1): less.
const DAY = { hall: 1.15, room: 0.35, back: 0.6, col: [1.0, 0.97, 0.92], lamp: [1.0, 0.76, 0.5], far: 24, enough: 0.25 };          // (enough: what is as bright as that without it, before the film's curve, gets none of it; under a seventh of that all)
let roofed = null;                       // { x, y, z, on, open: bearings }: asked once where somebody speaks, kept for all who speak near there
function roofAt(g, at) {
  // (no roof: asked again after a second, the hall may only just have come in; in the open field that is all it ever costs)
  const now = performance.now(), d = roofed ? Math.hypot(at.x - roofed.x, at.z - roofed.z) : 0; if (roofed && (roofed.found ? d < 3 && Math.abs(at.y - roofed.y) < 2 : d < 30 && now - roofed.t < 1000)) return roofed;
  // (looked for from above: a palace's ceiling is hollow from below; and in all the tiles, the hall of the dice lies on the line between two)
  const to = (x, y, z) => { const q = at.clone(); q.x += x; q.y += y; q.z += z; return q; }, R = roofed = { t: now, x: at.x, y: at.y, z: at.z, found: !g.lineOfSight(to(0, 40, 0), at), on: false, open: [] };
  if (R.found) for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, q = to(Math.sin(a) * DAY.far, 0.3, Math.cos(a) * DAY.far); if (g.lineOfSight(at, q) && g.lineOfSight(q, at)) R.open.push(a); }          // (both ways: these walls too are hollow from within)
  R.on = R.found && R.open.length <= 6;          // (a hall has walls: under an awning or a great tree it is the light of outside)
  return R;
}
export const roofNow = () => roofed;
export function lightHall(at, eye, open, lamp, w) {
  const a0 = Math.atan2(eye.x - at.x, eye.z - at.z), side = open.slice().sort((p, q) => Math.abs(turn(p - a0)) - Math.abs(turn(q - a0)))[0], from = side !== undefined ? side : lamp ? Math.atan2(lamp.x - at.x, lamp.z - at.z) : a0 + 0.8;
  const a = sideOf(a0, from), l = Math.hypot(1, UP), c = side === undefined && lamp ? DAY.lamp : DAY.col;
  Object.assign(FACE.at, { x: at.x, y: at.y, z: at.z, w }); Object.assign(FACE.dir, { x: Math.sin(a) / l, y: UP / l, z: Math.cos(a) / l }); FACE.dir.w = -DAY.enough; Object.assign(FACE.col, { x: c[0], y: c[1], z: c[2], w: 2.5 });
}

// In the open by day with the sun behind him: what the bright land before him throws back, from the side the sun is on (Arjuna at the release of the
// white horse was a black shape before the morning sky).  back: how far the sun is behind him, 0 to 1 (scene_shot.js sunBehind)
export function lightBack(at, eye, sun, back) {
  if (!(back > 0.02)) { FACE.at.w = 0; return; }
  const a = sideOf(Math.atan2(eye.x - at.x, eye.z - at.z), Math.atan2(sun.x, sun.z)), l = Math.hypot(1, UP);
  Object.assign(FACE.at, { x: at.x, y: at.y, z: at.z, w: DAY.back * Math.min(1, back) }); Object.assign(FACE.dir, { x: Math.sin(a) / l, y: UP / l, z: Math.cos(a) / l }); FACE.dir.w = 0; Object.assign(FACE.col, { x: 1, y: 0.92, z: 0.82, w: 2.5 });
}

// once a picture (game.js cameraUpdate): room: more than 1 under a roof, where the walls throw the light back (look.js fillFaces)
let who = null, fire = null, asked = 0;
export function faceLight(g, room) {
  const L = g.c.looks, w = g.cine && g.cine.who, x = w && (w.speaker || w.told); if (!x || !L || L.byDay === undefined) { FACE.at.w = 0; who = null; return; }
  const at = g.face(x), now = performance.now(), night = 1 - L.byDay; if (x !== who || now - asked > 1000) { who = x; asked = now; fire = L.fireNear ? L.fireNear(at, FIRE_M) : null; }
  if (night < 0.5) { const R = room > 1 ? null : roofAt(g, at); if (R && !R.on) lightBack(at, g.camera.position, L.sunDir, (L.backLit || 0) * L.byDay); else lightHall(at, g.camera.position, R ? R.open : [], fire, R ? DAY.hall : DAY.room * L.byDay); return; }
  if (room > 1) { FACE.at.w = 0; return; }
  lightFace(at, g.camera.position, night, fire, L.sunDir);
}
