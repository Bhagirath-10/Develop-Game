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
const _f = new THREE.Frustum(), _m = new THREE.Matrix4();
export function drawPieces(mesh, parts = [{ c: mesh, at: 0 }]) {
  return function (renderer, _scene, camera) {
    _f.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld), renderer.coordinateSystem);
    const t = mesh._indirectTexture, I = t.image.data, S = mesh._multiDrawStarts, N = mesh._multiDrawCounts, bytes = mesh.geometry.index.array.BYTES_PER_ELEMENT; let n = 0, other = !t.version;
    for (const { c, at } of parts) {
      if (c !== mesh && !c.visible) continue; const D = c._drawInfo;
      for (let i = 0; i < D.length; i++) { const k = at + i; if (!D[i].visible || !_f.intersectsBox(mesh._bounds[k].box)) continue; const r = mesh._drawRanges[k]; S[n] = r.start * bytes; N[n] = r.count; if (I[n] !== k) { I[n] = k; other = true; } n++; }
    }
    // (the list goes to the card only when it is another one)
    if (other) t.needsUpdate = true; mesh._multiDrawCount = n; mesh._visibilityChanged = false;
  };
}
export const BIG_FACE = 2;            // m2 of one triangle (at 4 a tenth of the large surfaces was still lost: they are of several triangles)
// twice the area is asked for squared, so no root is needed; X, Y, Z: the corners in metres
export function bigFace(X, Y, Z, a, b, c, least = BIG_FACE) {
  const ux = X[b] - X[a], uy = Y[b] - Y[a], uz = Z[b] - Z[a], vx = X[c] - X[a], vy = Y[c] - Y[a], vz = Z[c] - Z[a];
  const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
  return x * x + y * y + z * z > 4 * least * least;
}
