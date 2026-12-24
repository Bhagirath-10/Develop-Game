// The swords, shields and spears in people's hands are one draw together on the phone: each was a draw of its own, up to fourteen in a fight.  The
// meshes stay in the hand (they give the place), on no layer, so they are not drawn; one list of them is, filled at the start of every picture
// (look.js), as the patches under the feet are (crowd.js drawFeet).
import * as THREE from 'three';
import { crowd } from './crowd.js';

const MOST = 48, CORNERS = 24000;
const held = new Set();                   // WeakRefs of the meshes (people come and go)
let batch = null, shapes = new Map(), made = 0, was = 0;

// a weapon's mesh (game/player/weapons.js), and each copy of one: they all have the one material and position, normal and colour only
export function holdMesh(m) { if (m) held.add(new WeakRef(m)); return m; }
// (a shape new to the list goes in here, before three.js draws: put in while it draws, its corners never reach the card)
function shapeOf(g) {
  let k = shapes.get(g); if (k === undefined) { try { k = batch.addGeometry(g); } catch { k = -1; } shapes.set(g, k); } return k;      // (-1: no room, it stays a draw of its own)
}
export function drawHeld(scene) {
  const on = crowd.on && !crowd.plain; let n = 0;
  for (const w of held) {
    const m = w.deref(); if (!m) { held.delete(w); continue; } let up = m, shown = on; while (up && !up.isScene) { if (!up.visible) shown = false; up = up.parent; }
    const mine = on && up === scene && !m.castShadow && !m.geometry.index && (!batch || m.material === batch.userData.of); if (!mine) { if (m.userData.listed) { m.userData.listed = false; m.layers.mask = 1; } continue; }
    if (!batch) { batch = new THREE.BatchedMesh(MOST, CORNERS, 0, m.material.clone()); batch.name = 'held_weapons'; batch.userData.of = m.material; batch.frustumCulled = false; batch.raycast = () => {}; batch.receiveShadow = m.receiveShadow; }
    const k = shapeOf(m.geometry), room = k >= 0 && (n < MOST || !shown); m.userData.listed = room; m.layers.mask = room ? 0 : 1; if (!room || !shown) continue;
    const i = n++; if (i >= made) { batch.addInstance(k); made++; } else if (batch.getGeometryIdAt(i) !== k) batch.setGeometryIdAt(i, k);
    batch.setMatrixAt(i, m.matrixWorld); if (!batch.getVisibleAt(i)) batch.setVisibleAt(i, true);
  }
  if (!batch) return; for (let i = n; i < was; i++) batch.setVisibleAt(i, false); was = n;
  if (batch.parent !== scene) { scene.add(batch); batch.updateMatrixWorld(true); } batch.visible = n > 0;
}
