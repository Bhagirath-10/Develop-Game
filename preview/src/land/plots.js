// The field plots of the land: the same integer hash in JS (here) and in the ground's shader (terrain.js landPlot):
// blocks of 240 m turned a little, cut into plots of 46-90 by 30-60 m, each sown (barley, wheat, mustard east of
// 10 km), ploughed or fallow.  cover.js stands the crops on them, build.js plants tree lines on some of their edges.
export function iH(px, py, s) {
  let x = (Math.imul(px | 0, 1597334677) ^ Math.imul(py | 0, 3812015801 | 0) ^ Math.imul(s | 0, 2798796415 | 0)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 2246822519 | 0) >>> 0;
  x = (x ^ (x >>> 13)) >>> 0;
  return (x & 16777215) / 16777216;
}
// P: absolute metres (east, north) -> { kind (0 barley, 1 wheat, 2 ploughed, 3 fallow, 4 mustard), edge (m to its bund), along (row direction angle) }
export function landPlot(Px, Py) {
  const bx = Math.floor(Px / 240), by = Math.floor(Py / 240);
  const a = (iH(bx, by, 1) - 0.5) * 0.9, c = Math.cos(a), sn = Math.sin(a);
  const dx = Px - bx * 240, dy = Py - by * 240;
  const qx = c * dx + sn * dy, qy = -sn * dx + c * dy;
  const sx = 46 + iH(bx, by, 2) * 44, sy = 30 + iH(bx, by, 3) * 30;
  const ix = Math.floor(qx / sx), iy = Math.floor(qy / sy);
  const hs = iH(ix + Math.imul(bx, 7919), iy + Math.imul(by, 104729), 4);
  const kind = hs < 0.3 ? 0 : hs < 0.52 ? (Px > 10000 && hs < 0.42 ? 4 : 1) : hs < 0.76 ? 2 : 3;
  const fx = qx / sx - ix, fy = qy / sy - iy;
  const edge = Math.min(fx * sx, (1 - fx) * sx, fy * sy, (1 - fy) * sy);
  return { kind, edge, angle: a, hs };
}

