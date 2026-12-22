// The pictures of the open land's plants (green.js), painted by code on one sheet of 512 x 512: four tall ones of
// 128 x 256 above, two rows of four of 128 x 128 below.  Grasses and leaves are painted pale and take their colour from
// the place they grow in (green_place.js); plumes, flowers, leaves on the ground and lotus have their own colours.
import * as THREE from 'three';

const KASA = 0, KASA2 = 1, STRAW = 2, REED = 3, KUSHA = 4, BLOOM = 5, BER = 6, VASA = 7, KARIRA = 8, LITTER = 9, LOTUS = 10, HALVES = 11;          // (HALVES: a lotus flower on the left, plain rock on the right)
const S = 512, TAU = Math.PI * 2, CUT = 0.42;           // CUT: the alpha a point needs to be drawn (as the town's grass)
// a picture's place on the sheet: u0, v0, u1, v1 (a little inside its edge)
const box = (k) => { const x = (k % 4) / 4, e = 0.003; return k < 4 ? [x + e, 0.5 + e, x + 0.25 - e, 1 - e] : [x + e, (k < 8 ? 0.25 : 0) + e, x + 0.25 - e, (k < 8 ? 0.5 : 0.25) - e]; };
const half = (k, right) => { const b = box(k), m = (b[0] + b[2]) / 2; return right ? [m + 0.025, b[1] + 0.03, b[2] - 0.02, b[3] - 0.03] : [b[0], b[1], m - 0.004, b[3]]; };
export const UV = { KASA: box(KASA), KASA2: box(KASA2), STRAW: box(STRAW), REED: box(REED), KUSHA: box(KUSHA), BLOOM: box(BLOOM), BER: box(BER), VASA: box(VASA), KARIRA: box(KARIRA), LITTER: box(LITTER), LOTUS: box(LOTUS), FLOWER: half(HALVES, false), ROCK: half(HALVES, true) };

export function greenTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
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
    const ch = k < 4 ? 256 : 128, x = (k % 4) * 128, y = k < 4 ? 0 : k < 8 ? 256 : 384;
    g.save(); g.beginPath(); g.rect(x + 2, y + 5, 124, ch - 5); g.clip(); g.translate(x + 64, y + ch); g.scale(1, -1); f(); g.restore();
  };
  const tuft = (n, spread, lean, h0, h1, w, s0, s1, droop = 0, warm = 1) => { for (let i = 0; i < n; i++) { const x = A(-spread, spread) * 64, t = i / n; blade(x, x * 1.15 + A(-lean, lean) * 64, A(h0, h1), A(w * 0.6, w * 1.3), grey(A(s0, s0 + (s1 - s0) * (0.4 + 0.6 * t)), warm), droop); } };
  // a seed head: a soft spike along the last part of a stalk
  const spike = (x, y, a, len, w, col, n = 14) => { g.strokeStyle = col; g.lineCap = 'round'; for (let i = 0; i < n; i++) { const t = i / n, px = x + Math.cos(a) * len * t, py = y + Math.sin(a) * len * t, s = Math.sin((t * 0.8 + 0.14) * Math.PI) * w; g.lineWidth = 1.5; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a + q * 0.75) * s * A(0.7, 1.2), py + Math.sin(a + q * 0.75) * s * A(0.7, 1.2)); g.stroke(); } } };
  const stalk = (x0, x1, y1, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, 0); g.quadraticCurveTo(x0 + (x1 - x0) * 0.3, y1 * 0.6, x1, y1); g.stroke(); };

  for (const k of [KASA, KASA2]) cell(k, () => {
    tuft(32, 0.32, 0.5, 80, 165, 2.6, 0.42, 0.8, 0.2);
    // the white plumes after the rains
    for (let i = 0; i < 9; i++) { const x = A(-24, 24), t = x * 1.5 + A(-18, 18), y = A(150, 205); stalk(x, t, y, 1.8, '#c9c7a0'); g.fillStyle = 'rgba(250,247,238,1)'; const L = A(34, 48), n = 16, lean = (t - x) * 0.012; for (let j = 0; j < n; j++) { const q = j / n, r = Math.sin((q * 0.86 + 0.1) * Math.PI) * 5.2 + 0.8; g.beginPath(); g.ellipse(t + lean * L * q * q * 1.5 + A(-1.4, 1.4), y - 12 + q * L, r * 0.72, r * 1.05, 0, 0, TAU); g.fill(); } }
    tuft(12, 0.34, 0.5, 40, 100, 2.6, 0.5, 0.9, 0.3);
  });
  cell(REED, () => { tuft(30, 0.36, 0.26, 130, 236, 3.6, 0.4, 0.9, 0.02); for (let i = 0; i < 5; i++) { const x = A(-26, 26), t = x + A(-10, 10), y = A(170, 222); stalk(x, t, y, 2.4, '#9aa070'); g.strokeStyle = '#7a5636'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(t, y - 20); g.lineTo(t + 0.5, y); g.stroke(); } tuft(12, 0.4, 0.3, 60, 130, 3.4, 0.5, 0.95); });
  cell(STRAW, () => { tuft(26, 0.32, 0.55, 80, 180, 2.4, 0.5, 0.9, 0.25, 1.02); for (let i = 0; i < 9; i++) { const x = A(-22, 22), t = x * 1.4 + A(-26, 26), y = A(160, 220); stalk(x, t, y, 1.7, grey(A(0.7, 0.95), 1.02)); spike(t, y - 16, 1.57 - (t - x) * 0.012, 26, 6, grey(A(0.8, 1), 1.02), 11); } tuft(14, 0.36, 0.5, 40, 100, 2.6, 0.55, 0.95, 0.3); });

  // the small ones
  cell(KUSHA, () => { tuft(54, 0.42, 0.72, 48, 118, 2.4, 0.42, 0.98, 0.1); });
  cell(BLOOM, () => {
    const cols = ['#f0c638', '#f6f1e4', '#f6dc6a', '#cda2d8', '#eab02c', '#efe6f2'], n = 13, leaf = '#7f9448';
    tuft(20, 0.6, 0.5, 24, 60, 2.6, 0.32, 0.6, 0.2);
    for (let i = 0; i < n; i++) {
      const x = A(-34, 34), t = x * 1.25 + A(-14, 14), y = A(52, 110); stalk(x, t, y, 1.8, leaf); g.fillStyle = leaf;
      for (const q of [0.3, 0.55]) { g.beginPath(); g.ellipse(x + (t - x) * q + (i % 2 ? 6 : -6), y * q, 7, 2.6, i % 2 ? 0.5 : -0.5, 0, TAU); g.fill(); }
      const r = A(4, 6.4), c = cols[i % cols.length]; g.fillStyle = c; for (let j = 0; j < 6; j++) { const a = j * 1.047; g.beginPath(); g.arc(t + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.6, r * 0.55, 0, TAU); g.fill(); } g.fillStyle = '#d8a028'; g.beginPath(); g.arc(t, y, r * 0.36, 0, TAU); g.fill();
    }
  });
  const leaves = (n, rx, ry, L, wide, s0, s1, stem) => { for (let i = 0; i < n; i++) { const a = A(0, TAU), d = Math.sqrt(R()), x = Math.cos(a) * rx * d, y = ry[0] + (Math.sin(a) * 0.5 * d + 0.5) * (ry[1] - ry[0]); if (stem && i % 6 === 0) stalk(x * 0.25, x, y, 1.6, stem); g.save(); g.translate(x, y); g.rotate(A(-1.3, 1.3) + (x < 0 ? Math.PI : 0)); g.fillStyle = grey(A(s0, s0 + (s1 - s0) * (0.35 + 0.65 * (y - ry[0]) / (ry[1] - ry[0])))); g.beginPath(); g.ellipse(L * 0.5, 0, L * A(0.4, 0.62), L * wide, 0, 0, TAU); g.fill(); g.restore(); } };
  cell(BER, () => { for (let i = 0; i < 15; i++) stalk(A(-6, 6), A(-52, 52), A(40, 112), A(1.4, 2.6), '#8a765c'); leaves(150, 56, [14, 116], 11, 0.32, 0.4, 1); g.fillStyle = '#c07a3a'; for (let i = 0; i < 12; i++) { g.beginPath(); g.arc(A(-44, 44), A(30, 100), 2.1, 0, TAU); g.fill(); } });
  cell(VASA, () => { for (let i = 0; i < 10; i++) stalk(A(-8, 8), A(-44, 44), A(50, 108), A(1.8, 3), '#7c7a50'); leaves(74, 54, [10, 112], 24, 0.24, 0.32, 1); });
  // karira: no leaves, green wiry twigs in a tangle, a few red flowers
  cell(KARIRA, () => { const tw = (x, y, a, l, w, d) => { const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l; g.strokeStyle = grey(A(0.5, 1)); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 0.3) * l * 0.5, y + Math.sin(a + 0.3) * l * 0.5, x1, y1); g.stroke(); if (d) for (let i = 0; i < 3; i++) tw(x + (x1 - x) * A(0.5, 1), y + (y1 - y) * A(0.5, 1), a + A(-0.95, 0.95), l * A(0.55, 0.85), Math.max(1.5, w * 0.72), d - 1); else if (R() < 0.1) { g.fillStyle = '#d2583a'; g.beginPath(); g.arc(x1, y1, 2.6, 0, TAU); g.fill(); } }; for (let i = 0; i < 9; i++) tw(A(-12, 12), 0, 1.57 + A(-0.8, 0.8), A(26, 37), 3, 3); });
  cell(HALVES, () => {
    // plain rock, with a few stains
    g.fillStyle = grey(0.8); g.fillRect(0, 0, 64, 128); for (let i = 0; i < 90; i++) { g.fillStyle = grey(A(0.6, 1), A(0.96, 1.06)); g.globalAlpha = 0.5; g.beginPath(); g.ellipse(A(2, 62), A(2, 124), A(2, 9), A(2, 6), A(0, 3), 0, TAU); g.fill(); } g.globalAlpha = 1;
    g.beginPath(); g.rect(-64, 0, 62, 128); g.clip(); g.translate(-32, 0); g.scale(0.86, 1); stalk(0, 0, 62, 3.4, '#6f8a48'); for (const [n, r, y, c0, c1] of [[9, 34, 74, '#e58fb0', '#f3b9cc'], [7, 25, 82, '#f0a6c0', '#fadbe5']]) for (let i = 0; i < n; i++) { const a = 0.35 + (i / (n - 1)) * 2.44; g.save(); g.translate(0, y - 14); g.rotate(a); g.fillStyle = i % 2 ? c0 : c1; g.beginPath(); g.ellipse(r * 0.62, 0, r * 0.62, r * 0.23, 0, 0, TAU); g.fill(); g.restore(); } });
  // lying flat (seen from above)
  const flat = (k, f) => cell(k, () => { g.translate(0, 64); f(); });
  flat(LITTER, () => { const cs = ['#8a6238', '#a47a48', '#6f4a2a', '#b89258', '#7d6a3a', '#96562e']; for (let i = 0; i < 30; i++) { const a = A(0, TAU), d = Math.sqrt(R()) * 52, l = A(8, 13); g.save(); g.translate(Math.cos(a) * d, Math.sin(a) * d); g.rotate(A(0, TAU)); g.fillStyle = cs[i % 6]; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(-l * 0.2, l * 0.62, l, 0); g.quadraticCurveTo(-l * 0.2, -l * 0.62, -l, 0); g.fill(); g.strokeStyle = 'rgba(60,40,24,0.8)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore(); } });
  flat(LOTUS, () => { for (const [x, y, r] of [[-24, 18, 27], [26, 26, 22], [10, -26, 28], [-34, -30, 17], [44, -14, 13]]) { const a = A(0, TAU); g.fillStyle = '#6f9455'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a, a + TAU - 0.28); g.closePath(); g.fill(); g.strokeStyle = '#8fb070'; g.lineWidth = 1.4; for (let i = 0; i < 9; i++) { const b = a + 0.2 + i * 0.66; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * r * 0.86, y + Math.sin(b) * r * 0.86); g.stroke(); } } });
  return sheet(g);
}

// The sheet as a texture, upside down as WebGL wants it: the empty points take the mean colour of their picture (else
// its small steps get dark edges), what stands is darker at its foot, and the small steps are made here: each picture
// keeps the part of itself that is drawn (else thin blades melt away far off)
function sheet(g) {
  const D = g.getImageData(0, 0, S, S).data, out = new Uint8Array(S * S * 4), at = (k) => [(k % 4) * 128, k < 4 ? 256 : k < 8 ? 128 : 0, k < 4 ? 256 : 128], want = new Float32Array(12), bar = Math.round(CUT * 255), hist = new Uint32Array(256);
  for (let k = 0; k < 12; k++) {
    const [x0, y0, h] = at(k), stands = k < LITTER; let r = 0, gg = 0, b = 0, n = 1e-6;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + 128; x++) { const i = ((S - 1 - y) * S + x) * 4; if (D[i + 3] > 128) { r += D[i]; gg += D[i + 1]; b += D[i + 2]; n++; } }
    r /= n; gg /= n; b /= n; want[k] = n / (128 * h);
    for (let y = y0; y < y0 + h; y++) { const f = stands ? 0.74 + (0.3 * (y - y0)) / h : 1; for (let x = x0; x < x0 + 128; x++) { const i = ((S - 1 - y) * S + x) * 4, o = (y * S + x) * 4, a = D[i + 3], e = a < 24; out[o] = Math.min(255, (e ? r : D[i]) * f); out[o + 1] = Math.min(255, (e ? gg : D[i + 1]) * f); out[o + 2] = Math.min(255, (e ? b : D[i + 2]) * f); out[o + 3] = a; } }
  }
  const mips = [{ data: out, width: S, height: S }];
  for (let s = S / 2, a = out; s >= 1; s /= 2) {
    const q = new Uint8Array(s * s * 4), w = s * 8;
    for (let y = 0, o = 0; y < s; y++) for (let x = 0; x < s; x++, o += 4) { const i = (y * w + x * 4) * 2; for (let c = 0; c < 4; c++) q[o + c] = (a[i + c] + a[i + c + 4] + a[i + c + w] + a[i + c + w + 4] + 2) >> 2; }
    a = q; const c = s / 4;
    if (c < 1) { mips.push({ data: q, width: s, height: s }); continue; }
    // (the next step is made of this one before its alpha is raised)
    const u = q.slice(); mips.push({ data: u, width: s, height: s });
    for (let k = 0; k < 12; k++) {
      const f = s / S, [X, Y, H] = at(k), x0 = X * f, y0 = Y * f, h = H * f; hist.fill(0); for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + c; x++) hist[q[(y * s + x) * 4 + 3]]++;
      let n = want[k] * c * h, t = 255; while (t > 1 && (n -= hist[t]) > 0) t--; const m = Math.min(6, Math.max(1, (bar + 1) / t));
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + c; x++) { const o = (y * s + x) * 4 + 3; u[o] = Math.min(255, q[o] * m); }
    }
  }
  const t = new THREE.DataTexture(out, S, S, THREE.RGBAFormat); t.mipmaps = mips; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = false; t.anisotropy = 2; t.needsUpdate = true;
  t.name = 'green_sheet'; return t;
}
