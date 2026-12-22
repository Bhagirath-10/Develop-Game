// The pictures of the open land's plants (green.js), painted by code on one sheet of 1024 x 512: eight tall ones of
// 128 x 256 above, two rows of eight of 128 x 128 below.  Grasses are painted pale and take their colour from the
// place they grow in (green_place.js); plumes, flowers, leaves on the ground and lotus have their own colours.
import * as THREE from 'three';

export const K = {
  MUNJA: 0, KASA: 1, RUSH: 2, STRAW: 3, TALLGREEN: 4, KASA2: 5, MUNJA2: 6, STALKS: 7,
  TURF: 8, KUSHA: 9, DRY: 10, YELLOW: 11, WHITE: 12, BROAD: 13, FERN: 14, SEWAN: 15,
  BER: 16, VASA: 17, LITTER: 18, LOTUS: 19, DURVA: 20, KARIRA: 21, FLOWER: 22, TWIGS: 23,
};
const W = 1024, H = 512, TAU = Math.PI * 2;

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
  // draws in the cell k with 0,0 in the middle of its floor and y up; f(width, height) in pixels
  const cell = (k, f) => {
    const tall = k < 8, cw = 128, ch = tall ? 256 : 128, x = (k % 8) * 128, y = tall ? 0 : k < 16 ? 256 : 384;
    g.save(); g.beginPath(); g.rect(x + 2, y + 5, cw - 4, ch - 5); g.clip(); g.translate(x + 64, y + ch); g.scale(1, -1); f(cw, ch); g.restore();
  };
  const tuft = (n, spread, lean, h0, h1, w, s0, s1, droop = 0, warm = 1) => { for (let i = 0; i < n; i++) { const x = A(-spread, spread) * 64, t = i / n; blade(x, x * 1.15 + A(-lean, lean) * 64, A(h0, h1), A(w * 0.6, w * 1.3), grey(A(s0, s0 + (s1 - s0) * (0.4 + 0.6 * t)), warm), droop); } };
  // a seed head: a soft spike along the last part of a stalk
  const spike = (x, y, a, len, w, col, n = 14) => { g.strokeStyle = col; g.lineCap = 'round'; for (let i = 0; i < n; i++) { const t = i / n, px = x + Math.cos(a) * len * t, py = y + Math.sin(a) * len * t, s = Math.sin((t * 0.8 + 0.14) * Math.PI) * w; g.lineWidth = 1.5; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a + q * 0.75) * s * A(0.7, 1.2), py + Math.sin(a + q * 0.75) * s * A(0.7, 1.2)); g.stroke(); } } };
  const stalk = (x0, x1, y1, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, 0); g.quadraticCurveTo(x0 + (x1 - x0) * 0.3, y1 * 0.6, x1, y1); g.stroke(); };

  // ------------------------------------------------ the tall ones
  for (const k of [K.MUNJA, K.MUNJA2]) cell(k, () => {
    tuft(34, 0.3, 0.72, 90, 190, 3.2, 0.45, 0.85, 0.35);
    for (let i = 0; i < (k === K.MUNJA ? 5 : 3); i++) { const x = A(-14, 14), t = x * 1.6 + A(-22, 22), y = A(180, 212); stalk(x, t, y, 2.4, '#b8a272'); spike(t, y - 26, 1.57 + (x - t) * -0.012, 46, 9, i % 2 ? '#d6c19c' : '#c0a07c', 20); }
    tuft(16, 0.32, 0.6, 50, 120, 3, 0.5, 0.95, 0.4);
  });
  for (const k of [K.KASA, K.KASA2]) cell(k, () => {
    tuft(32, 0.32, 0.5, 80, 165, 2.6, 0.42, 0.8, 0.2);
    // the white plumes after the rains
    for (let i = 0; i < 9; i++) { const x = A(-24, 24), t = x * 1.5 + A(-18, 18), y = A(150, 205); stalk(x, t, y, 1.8, '#c9c7a0'); g.fillStyle = 'rgba(250,247,238,1)'; const L = A(34, 48), n = 16, lean = (t - x) * 0.012; for (let j = 0; j < n; j++) { const q = j / n, r = Math.sin((q * 0.86 + 0.1) * Math.PI) * 5.2 + 0.8; g.beginPath(); g.ellipse(t + lean * L * q * q * 1.5 + A(-1.4, 1.4), y - 12 + q * L, r * 0.72, r * 1.05, 0, 0, TAU); g.fill(); } }
    tuft(12, 0.34, 0.5, 40, 100, 2.6, 0.5, 0.9, 0.3);
  });
  cell(K.RUSH, () => { tuft(30, 0.36, 0.26, 130, 236, 3.6, 0.4, 0.9, 0.02); for (let i = 0; i < 5; i++) { const x = A(-26, 26), t = x + A(-10, 10), y = A(170, 222); stalk(x, t, y, 2.4, '#9aa070'); g.strokeStyle = '#7a5636'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(t, y - 20); g.lineTo(t + 0.5, y); g.stroke(); } tuft(12, 0.4, 0.3, 60, 130, 3.4, 0.5, 0.95); });
  cell(K.STRAW, () => { tuft(26, 0.32, 0.55, 80, 180, 2.4, 0.5, 0.9, 0.25, 1.02); for (let i = 0; i < 9; i++) { const x = A(-22, 22), t = x * 1.4 + A(-26, 26), y = A(160, 220); stalk(x, t, y, 1.7, grey(A(0.7, 0.95), 1.02)); spike(t, y - 16, 1.57 - (t - x) * 0.012, 26, 6, grey(A(0.8, 1), 1.02), 11); } tuft(14, 0.36, 0.5, 40, 100, 2.6, 0.55, 0.95, 0.3); });
  cell(K.TALLGREEN, () => { tuft(36, 0.4, 0.55, 110, 236, 4, 0.42, 0.95, 0.3); tuft(18, 0.44, 0.6, 50, 140, 3.8, 0.55, 1, 0.4); });
  cell(K.STALKS, () => { for (let i = 0; i < 12; i++) { const x = A(-34, 34), t = x * 1.2 + A(-14, 14), y = A(120, 215); stalk(x, t, y, 2.2, '#9aa468'); g.fillStyle = grey(A(0.5, 0.85)); for (let j = 1; j < 7; j++) { const q = j / 7; for (const s of [-1, 1]) { g.save(); g.translate(x + (t - x) * q, y * q); g.rotate(s * 0.7 + (s < 0 ? Math.PI : 0)); g.beginPath(); g.ellipse(11, 0, 12 * (1.2 - q * 0.5), 3.6, 0, 0, TAU); g.fill(); g.restore(); } } } });

  // ------------------------------------------------ the small ones
  cell(K.TURF, () => tuft(74, 0.82, 0.34, 28, 92, 2.7, 0.45, 1, 0.15));
  cell(K.KUSHA, () => { tuft(54, 0.42, 0.72, 48, 118, 2.4, 0.42, 0.98, 0.1); });
  cell(K.DRY, () => { tuft(46, 0.46, 0.85, 40, 112, 2.2, 0.5, 1, 0.3, 1.02); for (let i = 0; i < 7; i++) { const x = A(-22, 22), t = x * 1.5 + A(-26, 26), y = A(88, 112); stalk(x, t, y, 1.4, grey(0.9)); spike(t, y - 10, 1.57 - (t - x) * 0.012, 14, 4.4, grey(1), 7); } });
  const heads = (k, cols, n, leaf) => cell(k, () => {
    tuft(20, 0.6, 0.5, 24, 60, 2.6, 0.32, 0.6, 0.2);
    for (let i = 0; i < n; i++) {
      const x = A(-34, 34), t = x * 1.25 + A(-14, 14), y = A(52, 110); stalk(x, t, y, 1.8, leaf); g.fillStyle = leaf;
      for (const q of [0.3, 0.55]) { g.beginPath(); g.ellipse(x + (t - x) * q + (i % 2 ? 6 : -6), y * q, 7, 2.6, i % 2 ? 0.5 : -0.5, 0, TAU); g.fill(); }
      const r = A(4, 6.4), c = cols[i % cols.length]; g.fillStyle = c; for (let j = 0; j < 6; j++) { const a = j * 1.047; g.beginPath(); g.arc(t + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.6, r * 0.55, 0, TAU); g.fill(); } g.fillStyle = '#d8a028'; g.beginPath(); g.arc(t, y, r * 0.36, 0, TAU); g.fill();
    }
  });
  heads(K.YELLOW, ['#f0c638', '#f6dc6a', '#eab02c'], 13, '#7f9448'); heads(K.WHITE, ['#f6f1e4', '#cda2d8', '#efe6f2', '#b487c4'], 12, '#7a9048');
  const leaves = (n, rx, ry, L, wide, s0, s1, stem) => { for (let i = 0; i < n; i++) { const a = A(0, TAU), d = Math.sqrt(R()), x = Math.cos(a) * rx * d, y = ry[0] + (Math.sin(a) * 0.5 * d + 0.5) * (ry[1] - ry[0]); if (stem && i % 6 === 0) stalk(x * 0.25, x, y, 1.6, stem); g.save(); g.translate(x, y); g.rotate(A(-1.3, 1.3) + (x < 0 ? Math.PI : 0)); g.fillStyle = grey(A(s0, s0 + (s1 - s0) * (0.35 + 0.65 * (y - ry[0]) / (ry[1] - ry[0])))); g.beginPath(); g.ellipse(L * 0.5, 0, L * A(0.4, 0.62), L * wide, 0, 0, TAU); g.fill(); g.restore(); } };
  cell(K.BROAD, () => leaves(46, 46, [8, 92], 25, 0.2, 0.36, 0.95, '#8a9058'));
  cell(K.FERN, () => { for (let i = 0; i < 13; i++) {
    const tip = ((i * 5) % 13 - 6) / 6 * 54 + A(-5, 5), y1 = A(58, 104) * (1 - Math.abs(tip) / 150), at = (q) => [tip * (0.25 * q + 0.75 * q * q), y1 * Math.sin(q * 2.05) / Math.sin(1.57)]; const col = grey(A(0.42, 0.98)); g.strokeStyle = col; g.lineCap = 'round';
    for (let j = 1; j < 17; j++) { const q = j / 17, [x, y] = at(q), [x2, y2] = at(q + 0.03), d = Math.hypot(x2 - x, y2 - y) || 1, ux = (x2 - x) / d, uy = (y2 - y) / d, l = Math.sin(q * 2.6 + 0.4) * 12 + 2; g.lineWidth = 2.6; for (const e of [-1, 1]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + (-uy * e + ux * 0.5) * l, y + (ux * e + uy * 0.5) * l); g.stroke(); } if (j > 1) { const [x0, y0] = at(q - 1 / 17); g.lineWidth = 1.6; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x, y); g.stroke(); } }
  } });
  cell(K.SEWAN, () => { tuft(86, 0.3, 1.05, 34, 108, 2, 0.45, 1, 0.42, 1.02); });
  cell(K.BER, () => { for (let i = 0; i < 15; i++) stalk(A(-6, 6), A(-52, 52), A(40, 112), A(1.4, 2.6), '#8a765c'); leaves(150, 56, [14, 116], 11, 0.32, 0.4, 1); g.fillStyle = '#c07a3a'; for (let i = 0; i < 12; i++) { g.beginPath(); g.arc(A(-44, 44), A(30, 100), 2.1, 0, TAU); g.fill(); } });
  cell(K.VASA, () => { for (let i = 0; i < 10; i++) stalk(A(-8, 8), A(-44, 44), A(50, 108), A(1.8, 3), '#7c7a50'); leaves(74, 54, [10, 112], 24, 0.24, 0.32, 1); });
  // karira: no leaves, green wiry twigs in a tangle, a few red flowers
  cell(K.KARIRA, () => { const tw = (x, y, a, l, w, d) => { const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l; g.strokeStyle = grey(A(0.5, 1)); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 0.3) * l * 0.5, y + Math.sin(a + 0.3) * l * 0.5, x1, y1); g.stroke(); if (d) for (let i = 0; i < 3; i++) tw(x + (x1 - x) * A(0.5, 1), y + (y1 - y) * A(0.5, 1), a + A(-0.95, 0.95), l * A(0.55, 0.85), Math.max(1.5, w * 0.72), d - 1); else if (R() < 0.1) { g.fillStyle = '#d2583a'; g.beginPath(); g.arc(x1, y1, 2.6, 0, TAU); g.fill(); } }; for (let i = 0; i < 9; i++) tw(A(-12, 12), 0, 1.57 + A(-0.8, 0.8), A(26, 37), 3, 3); });
  cell(K.TWIGS, () => { const tw = (x, y, a, l, w, d) => { const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l; g.strokeStyle = grey(A(0.6, 1), 1.02); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.stroke(); if (d) for (let i = 0; i < 3; i++) tw(x + (x1 - x) * A(0.4, 1), y + (y1 - y) * A(0.4, 1), a + A(-1, 1), l * A(0.5, 0.85), Math.max(1.4, w * 0.7), d - 1); }; for (let i = 0; i < 7; i++) tw(A(-8, 8), 0, 1.57 + A(-1, 1), A(28, 42), 3.2, 3); });
  cell(K.FLOWER, () => { stalk(0, 0, 62, 3.4, '#6f8a48'); for (const [n, r, y, c0, c1] of [[9, 34, 74, '#e58fb0', '#f3b9cc'], [7, 25, 82, '#f0a6c0', '#fadbe5']]) for (let i = 0; i < n; i++) { const a = 0.35 + (i / (n - 1)) * 2.44; g.save(); g.translate(0, y - 14); g.rotate(a); g.fillStyle = i % 2 ? c0 : c1; g.beginPath(); g.ellipse(r * 0.62, 0, r * 0.62, r * 0.23, 0, 0, TAU); g.fill(); g.restore(); } });

  // ------------------------------------------------ lying flat (seen from above)
  const flat = (k, f) => cell(k, () => { g.translate(0, 64); f(); });
  flat(K.LITTER, () => { const cs = ['#8a6238', '#a47a48', '#6f4a2a', '#b89258', '#7d6a3a', '#96562e']; for (let i = 0; i < 30; i++) { const a = A(0, TAU), d = Math.sqrt(R()) * 52, l = A(8, 13); g.save(); g.translate(Math.cos(a) * d, Math.sin(a) * d); g.rotate(A(0, TAU)); g.fillStyle = cs[i % 6]; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(-l * 0.2, l * 0.62, l, 0); g.quadraticCurveTo(-l * 0.2, -l * 0.62, -l, 0); g.fill(); g.strokeStyle = 'rgba(60,40,24,0.8)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore(); } });
  flat(K.LOTUS, () => { for (const [x, y, r] of [[-24, 18, 27], [26, 26, 22], [10, -26, 28], [-34, -30, 17], [44, -14, 13]]) { const a = A(0, TAU); g.fillStyle = '#6f9455'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a, a + TAU - 0.28); g.closePath(); g.fill(); g.strokeStyle = '#8fb070'; g.lineWidth = 1.4; for (let i = 0; i < 9; i++) { const b = a + 0.2 + i * 0.66; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * r * 0.86, y + Math.sin(b) * r * 0.86); g.stroke(); } } });
  flat(K.DURVA, () => { for (let i = 0; i < 190; i++) { const a = A(0, TAU), d = Math.pow(R(), 0.6) * 46, x = Math.cos(a) * d, y = Math.sin(a) * d, b = A(0, TAU), l = A(9, 17); g.strokeStyle = grey(A(0.5, 1)); g.lineWidth = A(1.6, 2.6); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(b) * l * 0.6, y + Math.sin(b) * l * 0.6, x + Math.cos(b + 0.5) * l, y + Math.sin(b + 0.5) * l); g.stroke(); } });
  return sheet(g);
}

// The sheet as a texture: the empty points take the mean colour of their picture (else its small steps get dark edges),
// upside down as WebGL wants it
function sheet(g) {
  const D = g.getImageData(0, 0, W, H).data, out = new Uint8Array(W * H * 4);
  for (let k = 0; k < 24; k++) {
    const x0 = (k % 8) * 128, y0 = k < 8 ? 0 : k < 16 ? 256 : 384, h = k < 8 ? 256 : 128; let r = 0, gg = 0, b = 0, n = 1e-6;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + 128; x++) { const i = (y * W + x) * 4; if (D[i + 3] > 128) { r += D[i]; gg += D[i + 1]; b += D[i + 2]; n++; } }
    r /= n; gg /= n; b /= n;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + 128; x++) { const i = (y * W + x) * 4, o = ((H - 1 - y) * W + x) * 4, a = D[i + 3], e = a < 24; out[o] = e ? r : D[i]; out[o + 1] = e ? gg : D[i + 1]; out[o + 2] = e ? b : D[i + 2]; out[o + 3] = a; }
  }
  const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true;
  t.name = 'green_sheet'; return t;
}
