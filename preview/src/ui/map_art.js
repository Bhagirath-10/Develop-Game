// The drawn signs of the painted map (plan 27, 9.1; package M1): trees, hills, snow peaks, fields, dunes, huts, the picture of each capital's own
// landmark, the lock of a land not yet open.  Drawn once by code, each at the size it is shown (art()), then laid down as small pictures.
// MAP_ART[kind](x, a): x: a canvas whose unit is the sign's width, 0, 0 its foot in the middle, y down; a: a number 0 to 1, so not all are alike.
import { MAPCOL as C } from './map_ground.js';

const blob = (x, pts, fill, line, w = 0.05) => { x.beginPath(); pts.forEach((p, i) => (p.length === 2 ? x[i ? 'lineTo' : 'moveTo'](p[0], p[1]) : x.quadraticCurveTo(...p))); x.closePath(); if (fill) { x.fillStyle = fill; x.fill(); } if (line) { x.strokeStyle = line; x.lineWidth = w; x.stroke(); } };
const disc = (x, X, Y, r, fill, line, w = 0.05) => { x.beginPath(); x.arc(X, Y, r, 0, Math.PI * 2); if (fill) { x.fillStyle = fill; x.fill(); } if (line) { x.strokeStyle = line; x.lineWidth = w; x.stroke(); } };
const box = (x, X, Y, w, h, fill, line = C.wall, lw = 0.035) => { if (fill) { x.fillStyle = fill; x.fillRect(X, Y, w, h); } if (line) { x.strokeStyle = line; x.lineWidth = lw; x.strokeRect(X, Y, w, h); } };
const roof = (x, X, Y, w, h, fill = C.gold) => blob(x, [[X - w / 2, Y], [X, Y - h], [X + w / 2, Y]], fill, C.wall, 0.035);
const dome = (x, X, Y, r, fill = C.gold) => { x.beginPath(); x.moveTo(X - r, Y); x.bezierCurveTo(X - r * 1.15, Y - r * 1.1, X - r * 0.35, Y - r * 1.2, X, Y - r * 1.75); x.bezierCurveTo(X + r * 0.35, Y - r * 1.2, X + r * 1.15, Y - r * 1.1, X + r, Y); x.closePath(); x.fillStyle = fill; x.fill(); x.strokeStyle = C.wall; x.lineWidth = 0.035; x.stroke(); };
const flag = (x, X, Y, h = 0.2) => { x.strokeStyle = C.wall; x.lineWidth = 0.03; x.beginPath(); x.moveTo(X, Y); x.lineTo(X, Y - h); x.stroke(); blob(x, [[X, Y - h], [X + h * 0.75, Y - h * 0.75], [X, Y - h * 0.5]], C.kingEdge); };
// a hill: a light left and a dark right side
const hill = (x, a, lit, dark, line, top = 0.72, flat = 0) => {
  const m = 0.02 + (a - 0.5) * 0.12, L = [[-0.5, 0], [-0.36, -top * 0.3, m - flat - 0.1, -top * 0.94], [m - flat, -top, m + flat, -top], [m + flat + 0.1, -top * 0.9, 0.5, 0]];
  blob(x, L, lit); x.save(); x.beginPath(); L.forEach((p, i) => (p.length === 2 ? x[i ? 'lineTo' : 'moveTo'](p[0], p[1]) : x.quadraticCurveTo(...p))); x.closePath(); x.clip();
  blob(x, [[m + flat, -top - 0.05], [m + flat + 0.05, -top * 0.55, m + flat - 0.07, -top * 0.35], [m + flat + 0.1, -top * 0.2, m + flat + 0.03, 0.05], [0.6, 0.05], [0.6, -top]], dark); x.restore();
  x.beginPath(); x.moveTo(-0.5, 0); x.quadraticCurveTo(-0.36, -top * 0.3, m - flat - 0.1, -top * 0.94); x.quadraticCurveTo(m - flat, -top, m + flat, -top); x.quadraticCurveTo(m + flat + 0.1, -top * 0.9, 0.5, 0); x.strokeStyle = line; x.lineWidth = 0.035; x.stroke();
};
const waves = (x, y0, n = 2) => { x.strokeStyle = C.water; x.lineWidth = 0.05; for (let k = 0; k < n; k++) { x.beginPath(); for (let i = 0; i <= 12; i++) { const X = -0.48 + i * 0.08, Y = y0 + k * 0.1 + Math.sin(i * Math.PI / 2) * 0.03; x[i ? 'lineTo' : 'moveTo'](X, Y); } x.stroke(); } };
const wall = (x, w = 0.86, h = 0.2) => { box(x, -w / 2, -h, w, h, C.block); for (let i = 0; i < 6; i++) box(x, -w / 2 + i * w / 5.5, -h - 0.06, w / 11, 0.06, C.block, null); box(x, -0.07, -h * 0.75, 0.14, h * 0.75, C.ink, null); };

export const MAP_ART = {
  // ---- woods
  crown(x, a) { disc(x, 0.09, -0.36, 0.36, 'rgba(42,26,16,0.28)'); disc(x, 0, -0.44, 0.38, a > 0.5 ? '#567341' : C.tree, '#38502a', 0.06); disc(x, -0.12, -0.56, 0.17, 'rgba(178,196,120,0.55)'); },
  pine(x, a) { x.fillStyle = '#5a3a22'; x.fillRect(-0.05, -0.2, 0.1, 0.2); blob(x, [[-0.34, -0.14], [0, -0.98 + a * 0.12], [0.34, -0.14]], '#4a6b45', '#2f4a30', 0.05); blob(x, [[-0.34, -0.14], [0, -0.98 + a * 0.12], [-0.04, -0.14]], 'rgba(170,190,130,0.4)'); },
  palm(x, a) { x.strokeStyle = '#7a5a34'; x.lineWidth = 0.08; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(0.02 + a * 0.12, -0.4, 0.05, -0.62); x.stroke(); x.strokeStyle = '#4f7a3a'; x.lineWidth = 0.09; x.lineCap = 'round'; for (const [p, q] of [[-0.36, -0.5], [-0.3, -0.82], [0.02, -0.96], [0.36, -0.82], [0.42, -0.5]]) { x.beginPath(); x.moveTo(0.05, -0.63); x.quadraticCurveTo((p + 0.05) / 2, q - 0.14, p, q); x.stroke(); } },
  thorn(x) { x.strokeStyle = '#6b6236'; x.lineWidth = 0.07; x.lineCap = 'round'; for (const [p, q] of [[-0.3, -0.36], [-0.1, -0.5], [0.12, -0.48], [0.32, -0.32]]) { x.beginPath(); x.moveTo(0, 0); x.lineTo(p, q); x.stroke(); disc(x, p, q, 0.1, '#8a8a4a'); } },
  // ---- hills
  hill_wood(x, a) { hill(x, a, '#9caf6a', '#64803f', '#3f552c', 0.56); for (const [p, q] of [[-0.24, -0.14], [-0.08, -0.32], [0.14, -0.2], [0.3, -0.08], [-0.02, -0.08]]) disc(x, p, q, 0.055, '#3f5a2e'); },
  hill_grass(x, a) { hill(x, a, '#cdbf7c', '#a08c4c', '#6e5c30', 0.42); },
  hill_rock(x, a) { hill(x, a, '#d8ae7e', C.rockDark, C.wall, 0.62); x.strokeStyle = 'rgba(90,58,34,0.6)'; x.lineWidth = 0.03; for (const [p, q, r, s] of [[-0.2, -0.12, -0.1, -0.34], [-0.06, -0.1, 0, -0.28], [0.18, -0.1, 0.12, -0.3]]) { x.beginPath(); x.moveTo(p, q); x.lineTo(r, s); x.stroke(); } },
  hill_boulders(x) { for (const [p, q, r] of [[-0.26, -0.14, 0.18], [0.24, -0.13, 0.17], [0, -0.17, 0.22], [-0.06, -0.42, 0.17], [0.17, -0.36, 0.13]]) { disc(x, p, q, r, '#d3a87a', C.wall, 0.035); x.beginPath(); x.arc(p, q, r - 0.02, -0.9, 1.6); x.arc(p - r * 0.35, q - r * 0.2, r * 0.95, 1.3, -0.6, true); x.closePath(); x.fillStyle = 'rgba(122,82,48,0.6)'; x.fill(); } },
  hill_bare(x, a) { hill(x, a, '#d9b686', '#a5743f', C.wall, 0.42, 0.16); },
  hill_burnt(x, a) { hill(x, a, '#b39a78', '#6d553c', C.ink, 0.44); },
  hill_sand(x, a) { hill(x, a, '#f4e2ae', '#d2ab66', '#a07c40', 0.4); },
  peak(x, a) { const m = (a - 0.5) * 0.16, t = -0.82; blob(x, [[-0.5, 0], [m, t], [0.5, 0]], '#c3ab8c', '#5c5a62', 0.035); blob(x, [[m, t], [m + 0.06, -0.42], [m - 0.06, -0.25], [m + 0.08, 0], [0.5, 0]], '#8794a8'); blob(x, [[m, t], [m - 0.22, -0.46], [m - 0.12, -0.5], [m - 0.06, -0.4], [m + 0.03, -0.5]], C.snow); blob(x, [[m, t], [m + 0.03, -0.5], [m + 0.12, -0.42], [m + 0.24, -0.44]], C.snowDark); x.strokeStyle = '#5c5a62'; x.lineWidth = 0.035; x.beginPath(); x.moveTo(-0.5, 0); x.lineTo(m, t); x.lineTo(0.5, 0); x.stroke(); },
  gully(x, a) { x.strokeStyle = 'rgba(122,78,40,0.75)'; x.lineWidth = 0.05; x.lineCap = 'round'; for (const k of [-0.26, 0, 0.26]) { x.beginPath(); x.moveTo(k - 0.12, -0.42 - a * 0.1); x.lineTo(k + 0.02, -0.28); x.lineTo(k - 0.06, -0.16); x.lineTo(k + 0.1, 0); x.stroke(); } },
  // ---- the plain
  field(x, a) { x.strokeStyle = 'rgba(140,112,52,0.62)'; x.lineWidth = 0.045; x.save(); x.translate(0, -0.2); x.rotate((a - 0.5) * 1.1); for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(-0.42, -0.18 + i * 0.12); x.lineTo(0.42 - (i % 2) * 0.12, -0.18 + i * 0.12); x.stroke(); } x.restore(); },
  dune(x, a) { x.fillStyle = 'rgba(168,124,60,0.75)'; for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { const t = i / 6; x.beginPath(); x.arc(-0.45 + t * 0.9, -0.08 - r * 0.15 - Math.sin(t * Math.PI) * (0.12 + a * 0.06), 0.022, 0, Math.PI * 2); x.fill(); } },
  tuft(x) { x.strokeStyle = 'rgba(120,120,60,0.8)'; x.lineWidth = 0.06; x.lineCap = 'round'; for (const p of [-0.22, 0, 0.22]) { x.beginPath(); x.moveTo(0, 0); x.lineTo(p, -0.32); x.stroke(); } },
  // ---- where people live
  village(x) { for (const [X, Y, s] of [[-0.2, -0.24, 0.36], [0.22, -0.3, 0.34], [0.04, 0, 0.42]]) { box(x, X - s * 0.32, Y - s * 0.4, s * 0.64, s * 0.4, '#d8b27c'); roof(x, X, Y - s * 0.36, s, s * 0.52, '#9c7440'); } },
  camp(x) { for (const [X, Y, s] of [[-0.24, -0.1, 0.44], [0.2, 0, 0.56]]) { blob(x, [[X - s / 2, Y], [X, Y - s * 0.9], [X + s / 2, Y]], '#f3e6c6', C.wall, 0.04); blob(x, [[X, Y - s * 0.9], [X + s / 2, Y], [X + s * 0.12, Y]], '#c9a878'); } flag(x, 0.2, -0.48, 0.2); },
  herders_camp(x) { x.beginPath(); x.arc(0, -0.24, 0.4, Math.PI * 0.2, Math.PI * 1.9); x.strokeStyle = '#7a5a34'; x.lineWidth = 0.06; x.setLineDash([0.09, 0.07]); x.stroke(); x.setLineDash([]); roof(x, -0.08, -0.3, 0.42, 0.26, '#9c7440'); disc(x, 0.16, -0.18, 0.09, '#f3e6c6', C.wall, 0.03); disc(x, -0.1, -0.12, 0.09, '#a8744d', C.wall, 0.03); },
  ashrama(x) { disc(x, 0.22, -0.48, 0.28, C.tree, '#38502a', 0.05); x.fillStyle = '#5a3a22'; x.fillRect(0.18, -0.24, 0.08, 0.24); box(x, -0.4, -0.22, 0.44, 0.22, '#d8b27c'); roof(x, -0.18, -0.2, 0.62, 0.34, '#9c7440'); },
  fort(x) { box(x, -0.42, -0.36, 0.84, 0.36, '#c79a6a'); for (const X of [-0.46, 0.26]) { box(x, X, -0.56, 0.2, 0.56, '#b98a5c'); } box(x, -0.09, -0.24, 0.18, 0.24, C.ink, null); flag(x, 0, -0.36, 0.26); },
  town(x) { wall(x); box(x, -0.2, -0.46, 0.4, 0.26, C.top); roof(x, 0, -0.44, 0.56, 0.26); },
  // ---- each capital's own landmark
  hastinapura(x) { wall(x); for (const X of [-0.32, 0.2]) { box(x, X, -0.6, 0.12, 0.42, C.top); dome(x, X + 0.06, -0.6, 0.085); } box(x, -0.17, -0.5, 0.34, 0.3, C.top); roof(x, 0, -0.48, 0.5, 0.2); roof(x, 0, -0.63, 0.32, 0.18); flag(x, 0, -0.78, 0.16); },
  indraprastha(x) { box(x, -0.42, -0.14, 0.84, 0.14, C.snow); for (let i = 0; i < 6; i++) box(x, -0.35 + i * 0.125, -0.36, 0.06, 0.22, C.snow, C.wall, 0.025); box(x, -0.4, -0.42, 0.8, 0.07, C.gold); dome(x, 0, -0.42, 0.2); dome(x, -0.28, -0.42, 0.1); dome(x, 0.28, -0.42, 0.1); },
  kampilya(x) { waves(x, -0.06); for (const [w, y] of [[0.8, -0.28], [0.58, -0.44], [0.36, -0.6]]) box(x, -w / 2, y, w, 0.16, C.top); roof(x, 0, -0.6, 0.46, 0.24); flag(x, 0, -0.82, 0.16); },
  ahichchhatra(x) { box(x, -0.2, -0.44, 0.4, 0.44, C.top); box(x, -0.07, -0.2, 0.14, 0.2, C.ink, null); blob(x, [[-0.32, -0.42], [-0.5, -0.74, -0.24, -0.86], [0, -1.06, 0.24, -0.86], [0.5, -0.74, 0.32, -0.42], [0, -0.6, -0.32, -0.42]], C.gold, C.wall, 0.04); for (const p of [-0.2, -0.07, 0.07, 0.2]) disc(x, p, -0.7 - (Math.abs(p) < 0.1 ? 0.06 : 0), 0.035, C.ink); },
  mathura(x) { wall(x, 0.8, 0.16); for (const [X, w, h] of [[-0.24, 0.2, 0.42], [0.24, 0.2, 0.42], [0, 0.3, 0.72]]) { x.beginPath(); x.moveTo(X - w / 2, -0.14); x.quadraticCurveTo(X - w / 2, -0.14 - h * 0.7, X, -0.14 - h); x.quadraticCurveTo(X + w / 2, -0.14 - h * 0.7, X + w / 2, -0.14); x.closePath(); x.fillStyle = C.gold; x.fill(); x.strokeStyle = C.wall; x.lineWidth = 0.035; x.stroke(); disc(x, X, -0.16 - h, 0.035, C.wall); } },
  viratanagara(x) { box(x, -0.36, -0.28, 0.72, 0.28, '#d8b27c'); roof(x, 0, -0.26, 0.96, 0.3, '#b98a3c'); x.strokeStyle = C.wall; for (const [w, col] of [[0.13, C.wall], [0.075, C.gold]]) { x.lineWidth = w; x.strokeStyle = col; x.lineCap = 'round'; x.beginPath(); x.arc(0, -0.78, 0.22, Math.PI * 0.02, Math.PI * 0.98); x.stroke(); } box(x, -0.08, -0.18, 0.16, 0.18, C.ink, null); },
  dwaraka(x) { waves(x, -0.08, 2); box(x, -0.4, -0.3, 0.8, 0.16, C.snow); for (const [X, r, y] of [[-0.27, 0.1, -0.3], [0.27, 0.1, -0.3], [0, 0.17, -0.44]]) { box(x, X - r, y, r * 2, -0.14 - y, C.snow); dome(x, X, y, r); } flag(x, 0, -0.73, 0.18); },
  girivraja(x) { for (const [X, a, s] of [[-0.3, 0.3, 0.42], [0.3, 0.7, 0.42], [0, 0.5, 0.5]]) { x.save(); x.translate(X, -0.24); x.scale(s, s * 1.25); hill(x, a, '#d8ae7e', C.rockDark, C.wall, 0.72); x.restore(); } wall(x, 0.9, 0.2); roof(x, 0, -0.2, 0.3, 0.16); },
  takshashila(x) { box(x, -0.44, -0.12, 0.88, 0.12, C.top); for (let i = 0; i < 4; i++) box(x, -0.36 + i * 0.2, -0.42, 0.1, 0.3, C.top, C.wall, 0.025); roof(x, 0, -0.42, 0.96, 0.24); blob(x, [[-0.2, -0.76], [0, -0.7], [0.2, -0.76], [0.2, -0.9], [0, -0.84], [-0.2, -0.9]], C.snow, C.wall, 0.03); },
  varanavata(x) { wall(x, 0.7, 0.18); box(x, -0.2, -0.42, 0.4, 0.26, C.top); roof(x, 0, -0.4, 0.56, 0.22, '#b0603f'); flag(x, -0.28, -0.24, 0.3); flag(x, 0.28, -0.24, 0.3); flag(x, 0, -0.6, 0.18); },
  // ---- marks
  lock(x) { x.strokeStyle = C.grey; x.lineWidth = 0.13; x.beginPath(); x.arc(0, -0.55, 0.22, Math.PI, 0); x.stroke(); box(x, -0.34, -0.55, 0.68, 0.52, C.grey, null); disc(x, 0, -0.3, 0.08, C.cloth); },
};
// a sign as a small picture: kind, how wide on the screen (px), how fine (picture points a px), which of its four looks
const kept = new Map();
export function art(kind, wide, dpr = 1, look = 0) {
  const w = Math.max(3, Math.round(wide * dpr)), key = kind + '.' + w + '.' + look; let p = kept.get(key);
  if (!p) {
    if (kept.size > 500) kept.clear(); const cv = document.createElement('canvas'); cv.width = Math.ceil(w * 1.3); cv.height = Math.ceil(w * 1.4); const x = cv.getContext('2d'); x.translate(cv.width / 2, w * 1.2); x.scale(w, w); x.lineJoin = 'round';
    (MAP_ART[kind] || MAP_ART.town)(x, (look + 0.5) / 4); kept.set(key, (p = { cv, w }));
  }
  return p;
}
export function drawArt(ctx, kind, x, y, wide, dpr = 1, look = 0) { const p = art(kind, wide, dpr, look), k = wide / p.w; ctx.drawImage(p.cv, x - p.cv.width * k / 2, y - 1.2 * wide, p.cv.width * k, p.cv.height * k); }
// the weave of the cloth, a tile of 96 px that repeats
export function weave() {
  const n = 96, cv = document.createElement('canvas'); cv.width = cv.height = n; const x = cv.getContext('2d'), im = x.createImageData(n, n), d = im.data; let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), R = [], S = []; for (let i = 0; i < n; i++) { R.push(r()); S.push(r()); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 4, over = ((i >> 1) + (j >> 1)) & 1, v = (over ? R[j] : S[i]) * 0.7 + r() * 0.3; d[k] = v > 0.5 ? 255 : 70; d[k + 1] = v > 0.5 ? 246 : 48; d[k + 2] = v > 0.5 ? 220 : 24; d[k + 3] = Math.abs(v - 0.5) * 38; }
  x.putImageData(im, 0, 0); return cv;
}
