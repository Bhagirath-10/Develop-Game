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
function markUnder(skin, cloth) {
  if (!skin || !cloth.length || skin.geometry.attributes.under) return 0;
  const v = new THREE.Vector3(); let cx = 0, cz = 0, n = 0; const pts = [];
  for (const o of cloth) { const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.bindMatrix); pts.push(v.x, v.y, v.z); cx += v.x; cz += v.z; n++; } }
  if (!n) return 0; cx /= n; cz /= n;
  // the hem and the upper edge all round
  const low = new Float32Array(SECTORS).fill(1e9), top = new Float32Array(SECTORS).fill(-1e9), sec = (x, z) => Math.min(SECTORS - 1, Math.floor((Math.atan2(z - cz, x - cx) / (2 * Math.PI) + 0.5) * SECTORS));
  for (let i = 0; i < pts.length; i += 3) { const s = sec(pts[i], pts[i + 2]), y = pts[i + 1]; if (y < low[s]) low[s] = y; if (y > top[s]) top[s] = y; }
  const hem = low.map((y, s) => Math.max(y, low[(s + 1) % SECTORS], low[(s + SECTORS - 1) % SECTORS])), P = skin.geometry.attributes.position, J = skin.geometry.attributes.skinIndex, W = skin.geometry.attributes.skinWeight;
  const leg = skin.skeleton.bones.map((b) => /thigh|shin|foot|toe|pelvis|DEF-spine$|knee/i.test((b.userData && b.userData.name) || b.name)), out = new Int8Array(P.count); let k = 0;
  for (let i = 0; i < P.count; i++) {
    let w = 0; for (let q = 0; q < 4; q++) if (leg[J.getComponent(i, q)]) w += W.getComponent(i, q); if (w < 0.5) continue;       // (a hand that hangs beside the cloth is not under it)
    v.fromBufferAttribute(P, i).applyMatrix4(skin.bindMatrix); const s = sec(v.x, v.z); if (hem[s] > 1e8 || v.y > top[s]) continue;
    const u = Math.max(0, Math.min(1, 1 + (v.y - hem[s]) / FADE)); if (u > 0) { out[i] = Math.round(127 * u); k++; }
  }
  skin.geometry.setAttribute('under', new THREE.BufferAttribute(out, 1, true));
  for (const o of cloth) if (!o.geometry.attributes.under) o.geometry.setAttribute('under', new THREE.BufferAttribute(new Int8Array(o.geometry.attributes.position.count).fill(-127), 1, true));
  return k;
}
// a body read in, before anybody wears it
export function markBody(root) {
  let skin = null; const cloth = []; root.traverse((o) => { if (!o.isSkinnedMesh || Array.isArray(o.material)) return; if (/^Human\.body/i.test(o.material.name || '')) skin = o; else if (LOWER.test(o.material.name || '')) cloth.push(o); });
  return markUnder(skin, cloth.filter((o) => skin && (o.skeleton === skin.skeleton || o.skeleton.bones[0] === skin.skeleton.bones[0])));
}
// How much of the push a person has now, 0 or 1 and between: only on his feet.  One who sits, rides, kneels or lies has
// something right behind his legs (the bench, the animal, the ground), and his cloth lies another way.  He is on his feet
// while one thigh at least hangs down from the hip, whatever clip or pose made him stand so.  leg: [hip, knee, hip, knee] bones
const M = (b, i) => b.matrixWorld.elements[i];
export function onFeet(leg) {
  let k = -1; for (let i = 0; i < leg.length; i += 2) { const a = leg[i], b = leg[i + 1], x = M(b, 12) - M(a, 12), y = M(b, 13) - M(a, 13), z = M(b, 14) - M(a, 14); k = Math.max(k, -y / (Math.hypot(x, y, z) || 1)); }
  return THREE.MathUtils.smoothstep(k, 0.6, 0.8);
}
const LEG = ['DEF-thigh.L', 'DEF-shin.L', 'DEF-thigh.R', 'DEF-shin.R'], nameOf = (b) => (b.userData && b.userData.name) || b.name;
export const legOf = (skeleton) => { const l = LEG.map((n) => skeleton.bones.find((b) => nameOf(b) === n)); return l.every(Boolean) ? l : null; };
// The depth of a corner in metres farther from the camera, as in the shader below.  u: its number, y: how high it is over his
// feet now, y0: how high it was on the standing body.  What was above the hem is under the cloth wherever it is; what was
// below it only once it is lifted to the hem's height (a shin that swings back over the hem), so the shins of one who stands
// before a wall or on a step, and a foot that swings along a wall, stay where they are.  And never deeper than it is high over his feet: nothing goes into the ground
export function depthOf(u, y, y0, push = PUSH) {
  const S = THREE.MathUtils.smoothstep; return Math.max(0, Math.min(push * Math.max(S(u, 0.88, 1), u * S(y - y0, 0.03, 0.12) * S(y - y0 - (1 - u) * FADE, -0.14, -0.02)), 0.8 * y));
}
// The cloth on the far side of him goes back as far as the leg (far: how much farther from the camera than the middle of
// him the corner is on the standing body, m, level): under a hem that is lifted in a run one sees the leg and close behind
// it the cloth's back, and there the leg is before it.  (On the standing body: the lifted leg carries the cloth's back
// forward with it.  Not by the normals: a dhoti is made of two layers, each with its own.)
export const farOf = (far, push = PUSH) => push * THREE.MathUtils.smoothstep(far, -0.04, 0.08);
export const UNDER_KEY = '-under';
function deeper(sh, mine) {
  sh.uniforms.uUnder = mine; sh.uniforms.uUnderAll = underCloth;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float under;\nuniform float uUnder, uUnderAll;')
    .replace('#include <project_vertex>', `#include <project_vertex>
  float undK = uUnder * uUnderAll;
  if (undK > 0.0 && under != 0.0) {
    float undH = length(modelMatrix[1].xyz), undY = (modelMatrix * vec4(transformed, 1.0)).y - modelMatrix[3].y, undM, undD = max(0.1, length(mvPosition.xyz));
    if (under > 0.0) { float undL = undY - (bindMatrix * vec4(position, 1.0)).y * undH; undM = ${PUSH.toFixed(3)} * undK * max(smoothstep(0.88, 1.0, under), under * smoothstep(0.03, 0.12, undL) * smoothstep(-0.14, -0.02, undL - (1.0 - under) * ${FADE.toFixed(3)} * undH)); }
    else { vec2 undO = (mat3(modelMatrix) * (bindMatrix * vec4(position, 1.0)).xyz).xz; undM = ${PUSH.toFixed(3)} * undK * smoothstep(-0.04, 0.08, dot(undO, normalize(modelMatrix[3].xz - cameraPosition.xz))); }
    undM = min(undM, 0.8 * undY);
    if (undM > 0.0) { vec4 undP = projectionMatrix * vec4(mvPosition.xyz * (1.0 + undM / undD), 1.0); gl_Position.z = undP.z / undP.w * gl_Position.w; }
  }`);
}
// one person: his skin and his far body, each with its own number, worked out just before it is drawn
export function wireUnder(root) {
  root.traverse((o) => {
    if (!o.isSkinnedMesh || Array.isArray(o.material) || !o.geometry.attributes.under) return;
    const leg = legOf(o.skeleton), mine = { value: 0 }, m = o.material; if (!leg) return;
    const own = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? m.onBeforeCompile : null, key = m.customProgramCacheKey.bind(m);
    m.onBeforeCompile = function (sh, r) { if (own) own.call(this, sh, r); deeper(sh, mine); };
    // (the two sides of one shin do not go back by the same: seen from both sides one would look into the leg)
    if (/^Human\.body/i.test(m.name || '')) { m.side = THREE.FrontSide; m.shadowSide = THREE.DoubleSide; }
    m.customProgramCacheKey = () => key() + UNDER_KEY; o.userData.underNow = mine;
    // (joined.js has its own to do then, the colours of the parts and what is put away: without it he stood there all in white, with the spear that was taken off him)
    const was = Object.prototype.hasOwnProperty.call(o, 'onBeforeRender') ? o.onBeforeRender : null;
    o.onBeforeRender = function (...a) { if (was) was.apply(this, a); mine.value = onFeet(leg); };
  });
}
