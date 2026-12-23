// What a town mesh keeps when it is seen from far on the phone (src/world.js chunkMesh).
// Materials of fine detail (the beams, posts and rails of the timber houses: about half the town's triangles; pots,
// gold work, goods, cloth, the clay cows) are drawn only this near (m); from farther the walls and roofs read the same
// through the haze.  But some roofs, gates and halls are made of the same timber, and the market's awnings of the same
// cloth: from the main street the palace had no roof, only the stripes of its eaves before the sky.  So the large faces
// of these materials are drawn at every distance: 7 000 triangles of 450 000 in the largest tile, half its timber.
export const SHORT = { timber: 160, pot: 160, gold: 160, goods: 140, cloth: 140, cow: 140 };
export const BIG_FACE = 2;            // m2 of one triangle (at 4 a tenth of the large surfaces was still lost: they are of several triangles)
// twice the area is asked for squared, so no root is needed; X, Y, Z: the corners in metres
export function bigFace(X, Y, Z, a, b, c, least = BIG_FACE) {
  const ux = X[b] - X[a], uy = Y[b] - Y[a], uz = Z[b] - Z[a], vx = X[c] - X[a], vy = Y[c] - Y[a], vz = Z[c] - Z[a];
  const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
  return x * x + y * y + z * z > 4 * least * least;
}
