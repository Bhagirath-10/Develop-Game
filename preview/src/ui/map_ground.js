// The ground of the painted map (plan 27, 9.1): a cloth painted in flat warm colours, not a photo.  Plain, wood, rock with a light side to the
// north-west and a dark one, desert, snow.  Rivers, roads, trees and towns are drawn over it, sharp at every zoom (mapland.js, map_art.js).
// Runs in the land worker (land/build.js hands it on as paintLand): no page and no three.js here.
import { smooth, fbm } from '../land/noise.js';
import { WATER_Y } from '../land/spec.js';

export const MAPCOL = {
  cloth: '#d9c79e', plain: '#e6d3a3', field: '#dfd090', wood: '#8fa05e', tree: '#4f6b3a', rock: '#c79a6a', rockDark: '#8a6540', desert: '#efd9a0', shore: '#eddcb0',
  water: '#2f6f8f', bank: '#173f55', wave: '#8fc0cf', kingEdge: '#7a2f1d', king: '#f7ecd0', road: '#8c6a44', wall: '#5a3a22', side: '#a8744d', block: '#c4835a', top: '#d8a177', street: '#f2e4c0', gold: '#d9a02b', goldSide: '#9a6a14',
  ink: '#2a1a10', light: '#fbf1d8', snow: '#f7f6f1', snowDark: '#9fb4cf', sketch: '#9a7b52', grey: '#5c4b35', border: '#a63a26', way: '#ffbf2e',
};
const RGB = Object.fromEntries(Object.entries(MAPCOL).map(([k, h]) => [k, [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))]));
// how thick the wood is at a point, 0 to 1 (o: LandFn.sample): glades and groves, not one even sheet
export const woodAt = (o, x, y) => smooth(0.16, 0.42, o.forest * smooth(0.26, 0.56, fbm(x * 2.2, y * 2.2, 2, 61)));
const mix = (c, q, t) => { if (t > 0) { if (t > 1) t = 1; c[0] += (q[0] - c[0]) * t; c[1] += (q[1] - c[1]) * t; c[2] += (q[2] - c[2]) * t; } };

// box: [x0, y0, x1, y1] km; w x h pixels, north up
export function paintCloth(fn, box, w, h) {
  const px = new Uint8ClampedArray(w * h * 4), o = {}, sx = (box[2] - box[0]) / w, sy = (box[3] - box[1]) / h, W = w + 2, H = new Float32Array(W * (h + 2)), L = new Float32Array(w * h * 8), own = fn.looks ? new Uint8ClampedArray(w * h * 3) : null, p3 = [0, 0, 0], mpp = sx * 1000, c = [0, 0, 0];
  for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) {
    const x = box[0] + (i + 0.5) * sx, y = box[3] - (j + 0.5) * sy, k = (j * w + i) * 8; fn.sample(x, y, o); H[(j + 1) * W + i + 1] = o.h; if (i < 0 || j < 0 || i >= w || j >= h) continue;
    L[k] = woodAt(o, x, y); L[k + 1] = o.farm; L[k + 2] = o.sand; L[k + 3] = o.town; L[k + 4] = o.dune; L[k + 5] = o.gully; L[k + 6] = Math.max(o.wet, o.moat); L[k + 7] = fbm(x * 0.8, y * 0.8, 2, 67);
    if (own) { p3[0] = RGB.plain[0]; p3[1] = RGB.plain[1]; p3[2] = RGB.plain[2]; fn.looks.map(x, y, p3); own.set(p3, (j * w + i) * 3); }          // (each region's plain has the hue of its ground: land/region_look.js)
  }
  const far = Math.max(1, mpp / 60);          // (a coarse picture has the slopes of a coarse land: drawn a little stronger)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i, l = k * 8, q = (j + 1) * W + i + 1, hh = H[q], e = (H[q + 1] - H[q - 1]) / (2 * mpp) * far, n = (H[q - W] - H[q + W]) / (2 * mpp) * far, steep = Math.hypot(e, n), away = (n - e) * 0.707, wet = L[l + 6] > 0.05 || L[l + 2] > 0.05;
    const P = own ? (p3[0] = own[k * 3], p3[1] = own[k * 3 + 1], p3[2] = own[k * 3 + 2], p3) : RGB.plain; c[0] = P[0]; c[1] = P[1]; c[2] = P[2];
    mix(c, own ? [P[0] * 0.94, P[1] * 0.94, P[2] * 0.96] : RGB.cloth, (L[l + 7] - 0.5) * 1.1);                          // a wash, not one flat colour
    mix(c, RGB.field, L[l + 1] * (own ? 0.4 : 0.75)); mix(c, RGB.desert, L[l + 4] * (own ? 0.5 : 1)); mix(c, RGB.rock, L[l + 5] * 0.55); mix(c, RGB.shore, L[l + 2]); mix(c, RGB.wood, L[l] * 0.92); mix(c, RGB.street, smooth(0.5, 1, L[l + 3]) * 0.6);
    if (!wet || hh > 30) { mix(c, own ? [RGB.rock[0] * 0.55 + P[0] * 0.36, RGB.rock[1] * 0.55 + P[1] * 0.36, RGB.rock[2] * 0.55 + P[2] * 0.36] : RGB.rock, smooth(0.09, 0.3, steep) * 0.85); mix(c, RGB.rockDark, smooth(0.05, 0.38, away) * 0.8); mix(c, RGB.light, smooth(0.08, 0.4, -away) * 0.35); }
    const snow = smooth(2300, 3000, hh); if (snow > 0) { mix(c, RGB.snow, snow); mix(c, RGB.snowDark, snow * smooth(0.04, 0.45, away)); }
    if (hh < WATER_Y && !wet) mix(c, RGB.water, 1);                      // (a pool or the sea; the rivers are drawn from their own lines)
    px[k * 4] = c[0]; px[k * 4 + 1] = c[1]; px[k * 4 + 2] = c[2]; px[k * 4 + 3] = 255;
  }
  return px;
}
