// The white horses of the epic: Arjuna's team, whatever a mission calls a white team, the horse of the sacrifice.  The model has a bay
// coat; here it gets a white one, near and simple form alike.  Every white horse of the game shares these two pictures and materials.
import { coatLook } from '../render/people_look.js';
import * as THREE from 'three';
import { lookAt, whole } from '../render/pictures.js';

// is this team white?  model: the model's name in the mission; who: his ids (Arjuna's car is white under every name)
export const isWhite = (model, ...who) => (/white/.test(model || '') && /hors|chariot/.test(model)) || [model, ...who].some((x) => /(^|_)(arjuna|partha)(_|$)/.test(x || ''));
// the same for a man on a car of his own (who drives Arjuna stands on Arjuna's: acting.js withLord)
export const whiteCar = (n) => isWhite(n.model, n.npcId, n.localId);

// a white coat out of a dark one: the same hair and shade, light (each picture once)
const coats = new Map();
function whiteCoat(tex) {
  if (coats.has(tex)) return coats.get(tex); let out = tex;
  const paint = (I, c) => {
    c.width = I.width; c.height = I.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(I, 0, 0);
    const D = x.getImageData(0, 0, c.width, c.height), d = D.data; let sum = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40 && d[i] + d[i + 1] + d[i + 2] > 12) { sum += d[i] + d[i + 1] + d[i + 2]; n++; }
    const mid = sum / Math.max(1, n); for (let i = 0; i < d.length; i += 4) { const v = Math.min(224, 206 * Math.max(0.35, (d[i] + d[i + 1] + d[i + 2]) / (mid + 1)) ** 0.5); d[i] = v; d[i + 1] = v * 0.965; d[i + 2] = v * 0.89; }
    x.putImageData(D, 0, 0);
  };
  try {
    // (on a phone the page keeps only a little copy of the picture: with that one at once, and the whole one a moment later, render/pictures.js)
    const c = document.createElement('canvas'), little = !!(tex.image && tex.image.gone); paint(lookAt(tex), c); out = tex.clone(); out.source = new THREE.Source(c); out.needsUpdate = true;
    if (little) whole(tex).then((I) => { const c2 = document.createElement('canvas'); paint(I, c2); out.dispose(); out.source = new THREE.Source(c2); out.needsUpdate = true; }).catch(() => { /* the soft one stays */ });
  } catch { /* the picture cannot be read: the dark coat */ }
  coats.set(tex, out); return out;
}
// What stays dark on a white horse is laid on by its place on the body (metres, as the model stands): the eyes, the nostrils, a
// grey-pink muzzle, the inside of the ears, grey hooves; its lower legs and all that looks down are a little darker, so the sun
// does not take its form.  (In the picture of the brown one these places are hardly darker than the coat.)
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, shaded = new Map();
function whiteShades(geo) {
  if (shaded.has(geo)) return shaded.get(geo); const g = geo.clone(), P = g.attributes.position, N = g.attributes.normal, C = new Float32Array(P.count * 3), mix = (c, to, k) => { for (let j = 0; j < 3; j++) c[j] += (to[j] - c[j]) * k; };
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), form = (0.5 + 0.5 * step(-0.9, 0.7, N.getY(i))) * (0.72 + 0.28 * step(0.15, 0.75, y)), c = [form, form * 0.98, form * 0.95];
    mix(c, [0.3, 0.23, 0.22], 0.9 * step(0.17, 0.05, Math.hypot(y - 1.36, z - 1.28))); if (y > 1.93 && N.getZ(i) > 0.3) mix(c, [0.34, 0.26, 0.24], 0.8);
    mix(c, [0.13, 0.12, 0.11], step(0.12, 0.085, y)); if (Math.hypot(y - 1.378, z - 1.27) < 0.016) mix(c, [0.05, 0.04, 0.04], 1); if (Math.hypot(y - 1.766, z - 1.0775) < 0.024 && Math.abs(x) > 0.03) mix(c, [0.02, 0.014, 0.01], 1);
    C.set(c, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); shaded.set(geo, g); return g;
}

const white = new Map();
function whiteMat(m, skin) {
  if (white.has(m)) return white.get(m); const w = m.clone(); if (m.map) w.map = whiteCoat(m.map); if (skin) w.vertexColors = true;
  if (w.defines) for (const k of ['USE_CSM', 'CSM_CASCADES', 'CSM_FADE']) delete w.defines[k]; delete w.userData.csmId; delete w.userData.ownHook;          // (look.js sets it up afresh: a clone has not the hook of the brown one)
  white.set(m, w); return w;
}
// all of this horse's meshes white, or (on: false) its own coat again
export function whiten(o, on = true) {
  o.traverse((c) => {
    if (!c.isMesh || !!c.userData.brown === on) return;
    if (!on) { [c.geometry, c.material] = c.userData.brown; delete c.userData.brown; return; }
    const skin = !/hair/.test([].concat(c.material)[0].name); c.userData.brown = [c.geometry, c.material];
    if (skin) c.geometry = whiteShades(c.geometry); c.material = Array.isArray(c.material) ? c.material.map((m) => whiteMat(m, skin)) : whiteMat(c.material, skin);
  });
  coatLook(o); return o;
}
