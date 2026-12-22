// The pictures of the open land's big plants (green.js), painted by code on one sheet of 512 x 256: two tall ones of
// 128 x 256 (kasa grass with its white plumes, rushes) and three leafy ones of 128 x 128 (ber, vasa, karira).  Painted
// pale: they take their colour from the place they grow in (green_place.js).
import * as THREE from 'three';

const KASA = 0, REED = 1, BER = 2, VASA = 3, KARIRA = 4;
const W = 512, H = 256, TAU = Math.PI * 2, CUT = 0.42;           // CUT: the alpha a point needs to be drawn (as the town's grass)
// a picture's place in pixels from the lower left: x, y, width, height
const AT = [[0, 0, 128, 256], [128, 0, 128, 256], [256, 128, 128, 128], [384, 128, 128, 128], [256, 0, 128, 128]];
const box = (k) => { const [x, y, w, h] = AT[k], e = 1.5; return [(x + e) / W, (y + e) / H, (x + w - e) / W, (y + h - e) / H]; };
export const UV = { KASA: box(KASA), REED: box(REED), BER: box(BER), VASA: box(VASA), KARIRA: box(KARIRA) };

export function greenTexture() {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true });
  let seed = 41; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, A = (a, b) => a + (b - a) * R();
  const grey = (s, warm = 1) => `rgb(${Math.min(255, s * 255 * warm) | 0},${Math.min(255, s * 250) | 0},${Math.min(255, s * 215) | 0})`;
  // a blade: rooted at x0 on the floor, its tip at (x1, y1) up, w wide at the root; droop: how far the tip hangs over
  const blade = (x0, x1, y1, w, col, droop = 0) => {
    const mx = x0 + (x1 - x0) * 0.35, my = y1 * (0.62 + droop * 0.5);
    g.fillStyle = col; g.beginPath(); g.moveTo(x0 - w, 0); g.quadraticCurveTo(mx - w * 0.5, my, x1, y1); g.quadraticCurveTo(mx + w * 0.9, my - w * 0.6, x0 + w, 0); g.closePath(); g.fill();
  };
  // draws in the picture k with 0,0 in the middle of its floor and y up
  const cell = (k, f) => {
    const [x, y0, , ch] = AT[k], y = H - y0 - ch;
    g.save(); g.beginPath(); g.rect(x + 2, y + 5, 124, ch - 5); g.clip(); g.translate(x + 64, y + ch); g.scale(1, -1); f(); g.restore();
  };
  const tuft = (n, spread, lean, h0, h1, w, s0, s1, droop = 0, warm = 1) => { for (let i = 0; i < n; i++) { const x = A(-spread, spread) * 64, t = i / n; blade(x, x * 1.15 + A(-lean, lean) * 64, A(h0, h1), A(w * 0.6, w * 1.3), grey(A(s0, s0 + (s1 - s0) * (0.4 + 0.6 * t)), warm), droop); } };
  // a seed head: a soft spike along the last part of a stalk
  const spike = (x, y, a, len, w, col, n = 14) => { g.strokeStyle = col; g.lineCap = 'round'; for (let i = 0; i < n; i++) { const t = i / n, px = x + Math.cos(a) * len * t, py = y + Math.sin(a) * len * t, s = Math.sin((t * 0.8 + 0.14) * Math.PI) * w; g.lineWidth = 1.5; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a + q * 0.75) * s * A(0.7, 1.2), py + Math.sin(a + q * 0.75) * s * A(0.7, 1.2)); g.stroke(); } } };
  const stalk = (x0, x1, y1, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, 0); g.quadraticCurveTo(x0 + (x1 - x0) * 0.3, y1 * 0.6, x1, y1); g.stroke(); };

  cell(KASA, () => {
    tuft(32, 0.32, 0.5, 80, 165, 2.6, 0.42, 0.8, 0.2);
    // the white plumes after the rains
    for (let i = 0; i < 9; i++) { const x = A(-24, 24), t = x * 1.5 + A(-18, 18), y = A(150, 205); stalk(x, t, y, 1.8, '#c9c7a0'); g.fillStyle = 'rgba(250,247,238,1)'; const L = A(34, 48), n = 16, lean = (t - x) * 0.012; for (let j = 0; j < n; j++) { const q = j / n, r = Math.sin((q * 0.86 + 0.1) * Math.PI) * 5.2 + 0.8; g.beginPath(); g.ellipse(t + lean * L * q * q * 1.5 + A(-1.4, 1.4), y - 12 + q * L, r * 0.72, r * 1.05, 0, 0, TAU); g.fill(); } }
    tuft(12, 0.34, 0.5, 40, 100, 2.6, 0.5, 0.9, 0.3);
  });
  cell(REED, () => { tuft(30, 0.36, 0.26, 130, 236, 3.6, 0.4, 0.9, 0.02); for (let i = 0; i < 5; i++) { const x = A(-26, 26), t = x + A(-10, 10), y = A(170, 222); stalk(x, t, y, 2.4, '#9aa070'); g.strokeStyle = '#7a5636'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(t, y - 20); g.lineTo(t + 0.5, y); g.stroke(); } tuft(12, 0.4, 0.3, 60, 130, 3.4, 0.5, 0.95); });
  const leaves = (n, rx, ry, L, wide, s0, s1, stem) => { for (let i = 0; i < n; i++) { const a = A(0, TAU), d = Math.sqrt(R()), x = Math.cos(a) * rx * d, y = ry[0] + (Math.sin(a) * 0.5 * d + 0.5) * (ry[1] - ry[0]); if (stem && i % 6 === 0) stalk(x * 0.25, x, y, 1.6, stem); g.save(); g.translate(x, y); g.rotate(A(-1.3, 1.3) + (x < 0 ? Math.PI : 0)); g.fillStyle = grey(A(s0, s0 + (s1 - s0) * (0.35 + 0.65 * (y - ry[0]) / (ry[1] - ry[0])))); g.beginPath(); g.ellipse(L * 0.5, 0, L * A(0.4, 0.62), L * wide, 0, 0, TAU); g.fill(); g.restore(); } };
  cell(BER, () => { for (let i = 0; i < 15; i++) stalk(A(-6, 6), A(-52, 52), A(40, 112), A(1.4, 2.6), '#8a765c'); leaves(150, 56, [14, 116], 11, 0.32, 0.4, 1); g.fillStyle = '#c07a3a'; for (let i = 0; i < 12; i++) { g.beginPath(); g.arc(A(-44, 44), A(30, 100), 2.1, 0, TAU); g.fill(); } });
  cell(VASA, () => { for (let i = 0; i < 10; i++) stalk(A(-8, 8), A(-44, 44), A(50, 108), A(1.8, 3), '#7c7a50'); leaves(74, 54, [10, 112], 24, 0.24, 0.32, 1); });
  // karira: no leaves, green wiry twigs in a tangle, a few red flowers
  cell(KARIRA, () => { const tw = (x, y, a, l, w, d) => { const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l; g.strokeStyle = grey(A(0.5, 1)); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 0.3) * l * 0.5, y + Math.sin(a + 0.3) * l * 0.5, x1, y1); g.stroke(); if (d) for (let i = 0; i < 3; i++) tw(x + (x1 - x) * A(0.5, 1), y + (y1 - y) * A(0.5, 1), a + A(-0.95, 0.95), l * A(0.55, 0.85), Math.max(1.5, w * 0.72), d - 1); else if (R() < 0.1) { g.fillStyle = '#d2583a'; g.beginPath(); g.arc(x1, y1, 2.6, 0, TAU); g.fill(); } }; for (let i = 0; i < 9; i++) tw(A(-12, 12), 0, 1.57 + A(-0.8, 0.8), A(26, 37), 3, 3); });
  return sheet(g);
}

// The sheet as a texture, upside down as WebGL wants it: the empty points take the mean colour of their picture (else
// its small steps get dark edges), what stands is darker at its foot, and the small steps are made here: each picture
// keeps the part of itself that is drawn (else thin blades melt away far off)
function sheet(g) {
  const D = g.getImageData(0, 0, W, H).data, out = new Uint8Array(W * H * 4), want = [], bar = Math.round(CUT * 255), hist = new Uint32Array(256);
  for (const [x0, y0, w, h] of AT) {
    let r = 0, gg = 0, b = 0, n = 1e-6;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const i = ((H - 1 - y) * W + x) * 4; if (D[i + 3] > 128) { r += D[i]; gg += D[i + 1]; b += D[i + 2]; n++; } }
    r /= n; gg /= n; b /= n; want.push(n / (w * h));
    for (let y = y0; y < y0 + h; y++) { const f = 0.74 + (0.3 * (y - y0)) / h; for (let x = x0; x < x0 + w; x++) { const i = ((H - 1 - y) * W + x) * 4, o = (y * W + x) * 4, a = D[i + 3], e = a < 24; out[o] = Math.min(255, (e ? r : D[i]) * f); out[o + 1] = Math.min(255, (e ? gg : D[i + 1]) * f); out[o + 2] = Math.min(255, (e ? b : D[i + 2]) * f); out[o + 3] = a; } }
  }
  const mips = [{ data: out, width: W, height: H }];
  for (let w = W / 2, h = H / 2, a = out, aw = W, ah = H; w >= 1; aw = w, ah = h, w = w >> 1, h = Math.max(1, h >> 1)) {
    const q = new Uint8Array(w * h * 4), dy = ah > 1 ? aw * 4 : 0;
    for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) { const i = (y * 2 * aw + x * 2) * 4; for (let c = 0; c < 4; c++) q[o + c] = (a[i + c] + a[i + c + 4] + a[i + c + dy] + a[i + c + dy + 4] + 2) >> 2; }
    // (the next step is made of this one before its alpha is raised)
    a = q; const u = q.slice(); mips.push({ data: u, width: w, height: h }); if (w < 8) continue;
    AT.forEach((A, k) => {
      const f = w / W, x0 = A[0] * f, y0 = A[1] * f, x1 = x0 + A[2] * f, y1 = y0 + A[3] * f; hist.fill(0); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) hist[q[(y * w + x) * 4 + 3]]++;
      let n = want[k] * (x1 - x0) * (y1 - y0), t = 255; while (t > 1 && (n -= hist[t]) > 0) t--; const m = Math.min(6, Math.max(1, (bar + 1) / t));
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const o = (y * w + x) * 4 + 3; u[o] = Math.min(255, q[o] * m); }
    });
  }
  const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat); t.mipmaps = mips; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = false; t.anisotropy = 2; t.needsUpdate = true;
  t.name = 'green_sheet'; return t;
}
