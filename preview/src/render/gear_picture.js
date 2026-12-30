// What weapons and shields (game/player/weapons.js) and the chariot (mount.js) are made of from near: one picture for all of them, made here in code (nothing to download).  They had a colour at each
// corner and nothing between: the hero's shield, the largest thing on the screen but for the ground, was a brown blur.
// 1024 x 512 points (2.8 MB on the graphics card); on a weak phone 512 x 256 (0.7 MB), on one of the weakest 256 x 128 (0.2 MB).
//   left half   the face of the hide shield, 0.68 m across: hide with its short hair, the maker's rings in soot and red earth, studs of copper, the lacing at the hoop
//   right half  four squares: wood along v, leather, metal along v, cane wound round
import * as THREE from 'three';
import { RQ } from './quality.js';

// where each lies: u, v, width, height
export const CELL = { FACE: [0, 0, 0.5, 1], WOOD: [0.5, 0, 0.25, 0.5], LEATHER: [0.75, 0, 0.25, 0.5], METAL: [0.5, 0.5, 0.25, 0.5], CANE: [0.75, 0.5, 0.25, 0.5] };
export const FACE_M = 0.34;          // metres from the middle of the face to the edge of its square
export const PLAIN_L = 0.8;          // how light the four squares are in the middle: the colours of the corners are divided by it

export function gearData(H = 512, seed = 99) {
  const W = H * 2, d = new Uint8Array(W * H * 4); let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const G = new Float32Array(4096).map(rnd);
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), p = (i & 63) << 6, q = ((i + 1) & 63) << 6, m = j & 63, n = (j + 1) & 63; return (G[p | m] * (1 - a) + G[q | m] * a) * (1 - b) + (G[p | n] * (1 - a) + G[q | n] * a) * b; };
  const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const LIGHT = new Uint8Array(4097).map((_, i) => 255 * Math.pow(i / 4096, 1 / 2.2)), f = (v) => LIGHT[v <= 0 ? 0 : v >= 1 ? 4096 : (v * 4096) | 0];
  const put = (x, y, r, g, b) => { const k = (y * W + x) * 4; d[k] = f(r); d[k + 1] = f(g); d[k + 2] = f(b); d[k + 3] = 255; };
  const px = (2 * FACE_M) / H, STUDS = 14, LACES = 44;
  for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) {
    const X = (x + 0.5) * px - FACE_M, Y = (y + 0.5) * px - FACE_M, r = Math.sqrt(X * X + Y * Y); if (r > 0.33) { put(x, y, 0.09, 0.06, 0.035); continue; }          // (off the shield)
    const a = Math.atan2(Y, X), edge = (w) => px * 0.7 + w;
    // the hide: patches of the beast's coat, short hair that lies one way and swirls a little, worn pale where it is touched, darker toward the hoop
    const big = noise(X * 9 + 3, Y * 9 + 1) * 0.6 + noise(X * 23, Y * 23 + 7) * 0.4, dir = 0.5 + 1.1 * noise(X * 4 + 20, Y * 4), hx = X * Math.cos(dir) + Y * Math.sin(dir), hy = Y * Math.cos(dir) - X * Math.sin(dir);
    const hair = noise(hx * 45, hy * 330) * 0.55 + noise(hx * 90 + 9, hy * 640) * 0.45, coat = step(0.44, 0.56, big + 0.08 * (hair - 0.5));
    let R = 0.17 + 0.17 * coat, Gc = 0.092 + 0.118 * coat, B = 0.046 + 0.07 * coat, k = 0.62 + 0.76 * hair; k *= 1 - 0.35 * step(0.22, 0.32, r);
    const worn = step(0.6, 0.8, noise(X * 14 + 40, Y * 14) * 0.7 + noise(X * 60, Y * 60) * 0.3); R += 0.1 * worn; Gc += 0.08 * worn; B += 0.055 * worn;
    const rub = noise(X * 70 + 5, Y * 70);
    const ring = (at, half, c, strong) => { const t = strong * (1 - step(half, half + edge(0.0012), Math.abs(r - at))) * (0.55 + 0.45 * step(0.2, 0.5, rub)); R += (c[0] - R) * t; Gc += (c[1] - Gc) * t; B += (c[2] - B) * t; };
    ring(0.2, 0.0075, [0.026, 0.018, 0.013], 0.95); ring(0.178, 0.006, [0.27, 0.05, 0.025], 0.9); ring(0.1, 0.005, [0.026, 0.018, 0.013], 0.95); ring(0.115, 0.004, [0.27, 0.05, 0.025], 0.85);
    // (teeth of soot between the rings)
    { const n = 24, t = Math.abs(((a / 6.2832) * n + 100) % 1 - 0.5) * 2, h = (r - 0.122) / 0.05; if (h > 0 && h < 1) { const q = 0.85 * (1 - step(0, 0.09 + edge(0) / 0.03, t - (1 - h) * 0.85)) * (0.5 + 0.5 * step(0.2, 0.5, rub)); R += (0.034 - R) * q; Gc += (0.022 - Gc) * q; B += (0.015 - B) * q; } }
    // scars of old blows
    for (let i = 0; i < 5; i++) { const ca = i * 1.9 + 0.4, cx = 0.17 * Math.cos(i * 2.4 + 1), cy = 0.17 * Math.sin(i * 2.4 + 1), u = (X - cx) * Math.cos(ca) + (Y - cy) * Math.sin(ca), v = (Y - cy) * Math.cos(ca) - (X - cx) * Math.sin(ca) + u * u * 1.5, l = 0.045 + 0.02 * i / 5; if (Math.abs(u) < l) { const t = (1 - step(0.0008, 0.0008 + edge(0.001), Math.abs(v))) * (1 - Math.abs(u) / l); k *= 1 - 0.75 * t; const q = (1 - step(0.001, 0.0035, Math.abs(v - 0.003))) * (1 - Math.abs(u) / l) * 0.5; R += 0.16 * q; Gc += 0.12 * q; B += 0.08 * q; } }
    // the lacing over the hoop, and the shade under it
    if (r > 0.272) { const t = Math.abs(((a / 6.2832) * LACES + 100) % 1 - 0.5) * 2; if (r < 0.306) { const q = 1 - step(0.42, 0.42 + edge(0) / 0.02, t); R += (0.4 - R) * 0.8 * q; Gc += (0.29 - Gc) * 0.8 * q; B += (0.16 - B) * 0.8 * q; k *= 1 - 0.45 * step(0.45, 0.62, t) * (1 - step(0.62, 0.9, t)); } k *= 1 - 0.5 * step(0.292, 0.306, r); }
    // the studs
    { const sa = ((a / 6.2832) * STUDS + 100.5) % 1 - 0.5, sx = sa * (6.2832 / STUDS) * r, sy = r - 0.238, q = Math.sqrt(sx * sx + sy * sy) / 0.0098; if (q < 1.6) { k *= 1 - 0.7 * (1.6 - Math.max(1, q)) / 0.6; const t = 1 - step(1 - edge(0) / 0.0098, 1, q); if (t > 0) { const ang = a, lx = sx * Math.cos(ang + 1.5708) + sy * Math.cos(ang), ly = sx * Math.sin(ang + 1.5708) + sy * Math.sin(ang), l = 0.75 + 55 * (ly + 0.35 * lx); R = R * (1 - t) + t * 0.42 * l / k; Gc = Gc * (1 - t) + t * 0.215 * l / k; B = B * (1 - t) + t * 0.1 * l / k; } } }
    k *= 1 - 0.55 * (1 - step(0.058, 0.082, r));          // (the shade of the boss)
    put(x, y, R * k, Gc * k, B * k);
  }
  // the four squares: light or dark round PLAIN_L
  const C = H / 2;
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
    const u = (x + 0.5) / C, v = (y + 0.5) / C;
    { const w = (noise(v * 3, 5) - 0.5) * 0.25, g = noise((u + w * 0.2) * 34, v * 5) * 0.5 + noise(u * 110, v * 9 + 3) * 0.5, knot = noise(u * 5 + 9, v * 6), k = PLAIN_L * (0.48 + 1.04 * g) * (1 - 0.35 * step(0.7, 0.85, knot)); put(H + x, y, k, k * 0.98, k * 0.95); }
    { const p = noise(u * 30, v * 30) * 0.5 + noise(u * 80, v * 80 + 5) * 0.5, crease = Math.abs(noise(u * 9 + 3, v * 9) - 0.5), k = PLAIN_L * (0.55 + 0.9 * p) * (0.6 + 0.4 * step(0, 0.05, crease)); put(H + C + x, y, k, k, k); }
    { const l = noise(u * 90, v * 6) * 0.6 + noise(u * 220, v * 14 + 7) * 0.4, dent = noise(u * 11, v * 11 + 4), k = PLAIN_L * (0.62 + 0.76 * l) * (0.72 + 0.5 * dent); put(H + x, C + y, k, k * 0.99, k * 0.95); }
    { const t = (v * 16 + u * 2) % 1, k = PLAIN_L * (0.42 + 0.85 * Math.sin(Math.PI * Math.min(1, t * 1.02))) * (0.75 + 0.5 * noise(u * 60, v * 16)); put(H + C + x, C + y, k, k * 0.98, k * 0.92); }
  }
  return { d, W, H };
}
let tex = null;
export function gearPicture() {
  if (tex) return tex; const p = gearData(RQ.lite ? 128 : RQ.low ? 256 : 512);
  tex = new THREE.DataTexture(p.d, p.W, p.H, THREE.RGBAFormat); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = RQ.phone ? Math.min(4, RQ.aniso) : 8; tex.name = 'gear'; tex.needsUpdate = true;
  return tex;
}
// a part's own u, v (0 to 1) into the square of what it is made of (a little inside it: the next square must not show from far).  turn: along u what runs along v (a hoop, a rim)
export function into(g, cell, turn = false) {
  const [u, v, w, h] = CELL[cell], a = g.attributes.uv; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i); a.setXY(i, u + w * (0.03 + 0.94 * (turn ? y : x)), v + h * (0.03 + 0.94 * (turn ? x : y))); } return g;
}
