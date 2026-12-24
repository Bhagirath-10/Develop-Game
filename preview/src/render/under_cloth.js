// The legs under a dhoti or a sari.  A leg that swings in a step came through the cloth (a calf from behind, a shin at the
// front pleats): the cloth hangs on four bones of its own and cannot give way everywhere.  Here every corner of the skin
// that lies under the lower garment on the standing body gets a number, 0 to 1 (`under`), once when the body is read in, and
// the skin's shader draws that skin a little deeper than it is (PUSH metres away from the camera, only for who stands
// before whom, not where it stands).  So the cloth wins wherever the leg pokes out by less than that; a leg that swings
// out far (a kick, a roll) still shows whole.  Below the hem the number runs out to 0 toward the
// feet: a shin that swings back over the hem is under the cloth too (cut off at the hem it looked like a leg laid on the cloth).
import * as THREE from 'three';

export const LOWER = /^(dhoti|sari|lungi|antariya)/i;
export const PUSH = 0.2, FADE = 0.4;       // m: how much deeper, and over what length below the hem it runs out
const SECTORS = 24;
export const underCloth = { value: 1 };      // (0: as it was, for a picture of before)

// skin, cloth: skinned meshes of one body on one skeleton
export function markUnder(skin, cloth) {
  if (!skin || !cloth.length || skin.geometry.attributes.under) return 0;
  const v = new THREE.Vector3(); let cx = 0, cz = 0, n = 0; const pts = [];
  for (const o of cloth) { const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.bindMatrix); pts.push(v.x, v.y, v.z); cx += v.x; cz += v.z; n++; } }
  if (!n) return 0; cx /= n; cz /= n;
  // the hem and the upper edge all round
  const low = new Float32Array(SECTORS).fill(1e9), top = new Float32Array(SECTORS).fill(-1e9), sec = (x, z) => Math.min(SECTORS - 1, Math.floor((Math.atan2(z - cz, x - cx) / (2 * Math.PI) + 0.5) * SECTORS));
  for (let i = 0; i < pts.length; i += 3) { const s = sec(pts[i], pts[i + 2]), y = pts[i + 1]; if (y < low[s]) low[s] = y; if (y > top[s]) top[s] = y; }
  const hem = low.map((y, s) => Math.max(y, low[(s + 1) % SECTORS], low[(s + SECTORS - 1) % SECTORS])), P = skin.geometry.attributes.position, J = skin.geometry.attributes.skinIndex, W = skin.geometry.attributes.skinWeight;
  const leg = skin.skeleton.bones.map((b) => /thigh|shin|foot|toe|pelvis|DEF-spine$|knee/i.test((b.userData && b.userData.name) || b.name)), out = new Uint8Array(P.count); let k = 0;
  for (let i = 0; i < P.count; i++) {
    let w = 0; for (let q = 0; q < 4; q++) if (leg[J.getComponent(i, q)]) w += W.getComponent(i, q); if (w < 0.5) continue;       // (a hand that hangs beside the cloth is not under it)
    v.fromBufferAttribute(P, i).applyMatrix4(skin.bindMatrix); const s = sec(v.x, v.z); if (hem[s] > 1e8 || v.y > top[s]) continue;
    const u = Math.max(0, Math.min(1, 1 + (v.y - hem[s]) / FADE)); if (u > 0) { out[i] = Math.round(255 * u); k++; }
  }
  skin.geometry.setAttribute('under', new THREE.BufferAttribute(out, 1, true)); return k;
}
export function markBody(root) {
  let skin = null; const cloth = []; root.traverse((o) => { if (!o.isSkinnedMesh || Array.isArray(o.material)) return; if (/^Human\.body/i.test(o.material.name || '')) skin = o; else if (LOWER.test(o.material.name || '')) cloth.push(o); });
  return markUnder(skin, cloth.filter((o) => o.skeleton === skin?.skeleton || o.skeleton.bones[0] === skin?.skeleton.bones[0]));
}
// The skin's vertex shader: the depth of a place up to PUSH metres farther from the camera, the place in the picture unchanged.
// Never deeper than the place is high over his feet: a foot on the ground, the legs of one who lies or sits there do not go
// into the ground.
export const UNDER_KEY = '-under';
export function deeper(sh) {
  sh.uniforms.uUnder = underCloth;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float under;\nuniform float uUnder;')
    .replace('#include <project_vertex>', `#include <project_vertex>
  if (under * uUnder > 0.0) {
    float undM = min(${PUSH.toFixed(3)} * under * uUnder, 0.8 * ((modelMatrix * vec4(transformed, 1.0)).y - modelMatrix[3].y));
    if (undM > 0.0) { vec4 undP = projectionMatrix * vec4(mvPosition.xyz * (1.0 + undM / max(0.1, length(mvPosition.xyz))), 1.0); gl_Position.z = undP.z / undP.w * gl_Position.w; }
  }`);
}
// on an animal's back the cloth is laid anew over his thighs (game/player/riding.js) and right behind the leg is the animal:
// there the skin stays where it is
const PLAIN = new WeakMap(), FULL = new WeakMap();       // a body's geometry -> the same without the number, and back
export function underOff(root, off) {
  root.traverse((o) => {
    if (!o.isSkinnedMesh || !/^Human\.body/i.test((o.material && o.material.name) || '')) return; const g = o.geometry;
    if (!off) { if (FULL.has(g)) o.geometry = FULL.get(g); return; } if (!g.attributes.under) return;
    let p = PLAIN.get(g); if (!p) { p = new THREE.BufferGeometry(); for (const k in g.attributes) if (k !== 'under') p.setAttribute(k, g.attributes[k]); p.setIndex(g.index); p.userData = g.userData; p.boundingBox = g.boundingBox; p.boundingSphere = g.boundingSphere; PLAIN.set(g, p); FULL.set(p, g); }
    o.geometry = p;
  });
}
