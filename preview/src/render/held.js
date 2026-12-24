// The swords, shields and spears in people's hands are one draw together on the phone: each was a draw of its own, up to fourteen in a fight; and so are
// the things of a mission's people (a pot, a broom, a smith's hammer: up to nine in a camp).  The meshes stay in the hand (they give the place), on no
// layer, so they are not drawn; one list for each material is, filled at the start of every picture (look.js), as the patches under the feet are
// (crowd.js drawFeet).
import * as THREE from 'three';
import { crowd } from './crowd.js';

const MOST = 48, CORNERS = 24000;
const held = new Set();                   // WeakRefs of the meshes (people come and go)
const lists = new Map();                  // material -> { batch, shapes, made, n, was }

// a weapon's mesh (game/player/weapons.js), each copy of one, a thing in a mission's hands (game/acting.js): position, normal and colour only
export function holdMesh(m) { if (m) held.add(new WeakRef(m)); return m; }
function listOf(m) {
  let L = lists.get(m.material); if (L) return L;
  const b = new THREE.BatchedMesh(MOST, CORNERS, 0, m.material.clone()); b.name = m.material.name === 'acting_props' ? 'held_things' : 'held_weapons'; b.frustumCulled = false; b.raycast = () => {}; b.receiveShadow = m.receiveShadow;
  L = { batch: b, shapes: new Map(), made: 0, n: 0, was: 0 }; lists.set(m.material, L); return L;
}
// (a shape new to the list goes in here, before three.js draws: put in while it draws, its corners never reach the card)
function shapeOf(L, g) {
  let k = L.shapes.get(g); if (k === undefined) { try { k = L.batch.addGeometry(g); } catch { k = -1; } L.shapes.set(g, k); } return k;      // (-1: no room, it stays a draw of its own)
}
export function drawHeld(scene) {
  const on = crowd.on && !crowd.plain; for (const L of lists.values()) L.n = 0;
  for (const w of held) {
    const m = w.deref(); if (!m) { held.delete(w); continue; } let up = m, shown = on; while (up && !up.isScene) { if (!up.visible) shown = false; up = up.parent; }
    if (!(on && up === scene && !m.castShadow && !m.geometry.index)) { if (m.userData.listed) { m.userData.listed = false; m.layers.mask = 1; } continue; }
    const L = listOf(m), b = L.batch, k = shapeOf(L, m.geometry), room = k >= 0 && (L.n < MOST || !shown); m.userData.listed = room; m.layers.mask = room ? 0 : 1; if (!room || !shown) continue;
    const i = L.n++; if (i >= L.made) { b.addInstance(k); L.made++; } else if (b.getGeometryIdAt(i) !== k) b.setGeometryIdAt(i, k);
    b.setMatrixAt(i, m.matrixWorld); if (!b.getVisibleAt(i)) b.setVisibleAt(i, true);
  }
  for (const L of lists.values()) {
    const b = L.batch; for (let i = L.n; i < L.was; i++) b.setVisibleAt(i, false); L.was = L.n;
    if (b.parent !== scene) { if (!L.n) continue; scene.add(b); b.updateMatrixWorld(true); } b.visible = L.n > 0;
  }
}
