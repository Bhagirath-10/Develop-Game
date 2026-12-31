// What a town mesh keeps when it is seen from far on the phone (src/world.js chunkMesh).
// Materials of fine detail (the beams, posts and rails of the timber houses: about half the town's triangles; pots,
// gold work, goods, cloth, the clay cows) are drawn only this near (m); from farther the walls and roofs read the same
// through the haze.  But some roofs, gates and halls are made of the same timber, and the market's awnings of the same
// cloth: from the main street the palace had no roof, only the stripes of its eaves before the sky.  So the large faces
// of these materials are drawn at every distance: 7 000 triangles of 450 000 in the largest tile, half its timber.
import * as THREE from 'three';

export const SHORT = { timber: 160, pot: 160, gold: 160, goods: 140, cloth: 140, cow: 140 };
// Before each picture: the pieces that the camera sees, by their boxes.  (three.js takes the ball round each: round a square of 125 m of houses it reaches 90 m, and whole
// blocks beside and behind the camera were drawn.)  parts: the pieces are others' ([{ c, at }], town_one.js), which say whether they are to be seen
// Pieces that lie one after the other in the list are one stretch of it (their places are all the same: which piece a stretch is matters only to town_hidden.js, which draws them with
// a material of its own).  The boxes lie in one row of numbers, and of each only the corner that reaches farthest into a plane of the look is asked: 4,500 small pieces cost less than 1,600 large ones did.
const _f = new THREE.Frustum(), _m = new THREE.Matrix4(), rows = new WeakMap();
const rowOf = (mesh) => { let R = rows.get(mesh); if (!R) { R = new Float32Array(mesh._bounds.length * 6); mesh._bounds.forEach(({ box: { min: a, max: b } }, i) => R.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6)); rows.set(mesh, R); } return R; };
export function drawPieces(mesh, parts = [{ c: mesh, at: 0 }]) {
  const P = new Float64Array(24), from = new Uint8Array(18);
  return function (renderer, _scene, camera) {
    _f.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld), renderer.coordinateSystem);
    for (let p = 0; p < 6; p++) { const { normal: v, constant } = _f.planes[p]; P[p * 4] = v.x; P[p * 4 + 1] = v.y; P[p * 4 + 2] = v.z; P[p * 4 + 3] = constant; from[p * 3] = v.x > 0 ? 3 : 0; from[p * 3 + 1] = v.y > 0 ? 4 : 1; from[p * 3 + 2] = v.z > 0 ? 5 : 2; }
    const t = mesh._indirectTexture, I = t.image.data, S = mesh._multiDrawStarts, N = mesh._multiDrawCounts, bytes = mesh.geometry.index.array.BYTES_PER_ELEMENT, R = rowOf(mesh), named = !!mesh.material.isShaderMaterial; let n = 0, end = -1, other = !t.version;
    for (const { c, at } of parts) {
      if (c !== mesh && !c.visible) continue; const D = c._drawInfo;
      for (let i = 0; i < D.length; i++) {
        if (!D[i].visible) continue; const k = at + i, b = k * 6; let p = 0; for (; p < 6; p++) if (P[p * 4] * R[b + from[p * 3]] + P[p * 4 + 1] * R[b + from[p * 3 + 1]] + P[p * 4 + 2] * R[b + from[p * 3 + 2]] + P[p * 4 + 3] < 0) break; if (p < 6) continue;
        const r = mesh._drawRanges[k]; if (r.start === end && !named) { N[n - 1] += r.count; end += r.count; continue; }
        S[n] = r.start * bytes; N[n] = r.count; end = r.start + r.count; if (named && I[n] !== k) { I[n] = k; other = true; } n++;
      }
    }
    // (the list goes to the card only when it is another one)
    if (other) t.needsUpdate = true; mesh._multiDrawCount = n; mesh._visibilityChanged = false;
  };
}
// All pieces of a town lie where they were built: every one of them has the same place, and three.js kept that row of sixteen numbers for each piece, for each material and once more for
// the one draw of them all, here and on the card.  One picture of such rows serves all of them (more than a mesh has pieces does no harm: the shader asks for the row of its own number).
let same = null;
const placesFor = (n) => { if (!same || same.many < n) { let side = 64; while ((side * side) / 4 < n) side *= 2; const a = new Float32Array(side * side * 4); for (let i = 0; i < a.length; i += 16) { a[i] = a[i + 5] = a[i + 10] = a[i + 15] = 1; } same = new THREE.DataTexture(a, side, side, THREE.RGBAFormat, THREE.FloatType); same.many = (side * side) / 4; same.needsUpdate = true; same.dispose = () => {}; } return same; };
// n pieces for a mesh whose ranges and boxes are set: each in its own place, all to be seen.
export function inPlace(mesh, n) { mesh._matricesTexture = placesFor(n); mesh._drawInfo = Array.from({ length: n }, (_, i) => ({ visible: true, active: true, geometryIndex: i })); }
// it is not drawn itself: its pieces are another mesh's (town_one.js)
export function notDrawn(mesh) { mesh._multiDrawStarts = mesh._multiDrawCounts = new Int32Array(0); mesh._indirectTexture.image.data = new Uint32Array(0); }
export const BIG_FACE = 2;            // m2 of one triangle (at 4 a tenth of the large surfaces was still lost: they are of several triangles)
// twice the area is asked for squared, so no root is needed; X, Y, Z: the corners in metres
export function bigFace(X, Y, Z, a, b, c, least = BIG_FACE) {
  const ux = X[b] - X[a], uy = Y[b] - Y[a], uz = Z[b] - Z[a], vx = X[c] - X[a], vy = Y[c] - Y[a], vz = Z[c] - Z[a];
  const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
  return x * x + y * y + z * z > 4 * least * least;
}
