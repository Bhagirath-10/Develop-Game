// The light on the face of who speaks under the open sky by night.  A fire behind him was brighter than he was, and three
// metres from the camera his face could not be told from the back of his head.  So he gets what a film gives: the light of
// the nearest fire on his cheek, warm, from the side the fire is on; with no fire near, the moon's, cool.  It is no light
// of its own: one sum in the people's own shader (feel_look.js, RIM_LIGHT), within two and a half metres of his face.
import { FACE } from './feel_look.js';

const FIRE_M = 26;                       // how near a fire must be to be the one he is lit by
const LEAST = 0.6, MOST = 1.05;          // how far from the camera's side the light comes (radians): never from the lens itself, never from behind him
const UP = 0.3;                          // a fire's light comes from a little above the eyes, or it would draw a ghost's face
const WARM = [1.0, 0.62, 0.34], MOON = [0.62, 0.76, 1.0], HOW = 0.62;
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// from where the light comes: the bearing (x east, z south) of the fire seen from the face, brought round to the side of
// his face that the camera sees; eye: the bearing of the camera
export function sideOf(eye, light) { const d = turn(light - eye), s = d < 0 ? -1 : 1; return eye + s * Math.min(MOST, Math.max(LEAST, Math.abs(d))); }

// at: the face in the scene; eye: the camera; night: 0 to 1; fire: { x, z, d } or null; moon: the direction of the moon
export function lightFace(at, eye, night, fire, moon) {
  if (!at || night <= 0.01) { FACE.at.w = 0; return; }
  const a0 = Math.atan2(eye.x - at.x, eye.z - at.z), near = fire ? 1 - Math.min(1, Math.max(0, (fire.d - FIRE_M * 0.6) / (FIRE_M * 0.4))) : 0, from = near > 0 ? Math.atan2(fire.x - at.x, fire.z - at.z) : Math.atan2(moon.x, moon.z);
  const a = sideOf(a0, from), l = Math.hypot(1, UP), c = (i) => MOON[i] + (WARM[i] - MOON[i]) * near;
  Object.assign(FACE.at, { x: at.x, y: at.y, z: at.z, w: HOW * night }); Object.assign(FACE.dir, { x: Math.sin(a) / l, y: UP / l, z: Math.cos(a) / l }); Object.assign(FACE.col, { x: c(0), y: c(1), z: c(2) });
}

// once a picture (game.js cameraUpdate): room: more than 1 under a roof, where the walls throw the light back (look.js fillFaces)
let who = null, fire = null, asked = 0;
export function faceLight(g, room) {
  const L = g.c.looks, w = g.cine && g.cine.who, x = w && (w.speaker || w.told); if (!x || room > 1 || !L || L.byDay === undefined || L.byDay >= 1) { FACE.at.w = 0; who = null; return; }
  const at = g.face(x), now = performance.now(); if (x !== who || now - asked > 1000) { who = x; asked = now; fire = L.fireNear ? L.fireNear(at, FIRE_M) : null; }
  lightFace(at, g.camera.position, 1 - L.byDay, fire, L.sunDir);
}
