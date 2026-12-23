// The drawing the small games share: earth and sky, wheels, pins, people, beasts, prints.  Plain 2D canvas in a stage of
// 440 x 160 units (index.js scales it to the screen).  No pictures are loaded; everything here is our own.
export const W = 440, H = 160;
export const GOLD = '#d9a441', CREAM = '#f1e3c4', RED = '#c8553d', GREEN = '#9db866', INK = '#17100a';
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const mixC = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], clamp(t)))).join(',')})`; };
// a small random number maker with a seed: the same picture for the whole round
export const seeded = (s) => { let a = (s >>> 0) || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

export function lg(c, x0, y0, x1, y1, ...cols) { const g = c.createLinearGradient(x0, y0, x1, y1); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k)); return g; }
export function rg(c, x, y, r, ...cols) { const g = c.createRadialGradient(x, y, 0, x, y, r); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k)); return g; }
export function disc(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, 7); c.fillStyle = fill; c.fill(); }
export function oval(c, x, y, rx, ry, rot, fill) { c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot || 0, 0, 7); c.fillStyle = fill; c.fill(); }
export function line(c, pts, w, col, cap = 'round') { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.lineWidth = w; c.strokeStyle = col; c.lineCap = cap; c.lineJoin = 'round'; c.stroke(); }
export function shape(c, pts, fill, stroke, w = 1) { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = w; c.stroke(); } }
// a closed smooth shape through points
export function blob(c, p, fill, stroke, w = 1) {
  const n = p.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  c.beginPath(); let m = mid(p[n - 1], p[0]); c.moveTo(m[0], m[1]);
  for (let i = 0; i < n; i++) { m = mid(p[i], p[(i + 1) % n]); c.quadraticCurveTo(p[i][0], p[i][1], m[0], m[1]); }
  c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = w; c.stroke(); }
}
// a limb: a capsule that gets thinner
export function limb(c, x0, y0, x1, y1, r0, r1, fill) {
  const a = Math.atan2(y1 - y0, x1 - x0); c.beginPath(); c.arc(x0, y0, r0, a + Math.PI / 2, a - Math.PI / 2); c.arc(x1, y1, r1, a - Math.PI / 2, a + Math.PI / 2); c.closePath(); c.fillStyle = fill; c.fill();
}
// the joint between a and b with bones l1 and l2; bend: to which side
export function joint(ax, ay, bx, by, l1, l2, bend) {
  let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1e-3; const m = l1 + l2 - 0.01; if (d > m) { dx *= m / d; dy *= m / d; d = m; }
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  return [ax + (dx * a - dy * h * bend) / d, ay + (dy * a + dx * h * bend) / d];
}

// dusk or night over dry ground; y: where the ground begins; SKY.night: it is night in the world now (systems.js)
export const SKY = { night: false };
export function land(c, y, o = {}) {
  const night = o.night || SKY.night;
  c.fillStyle = night ? lg(c, 0, 0, 0, y, '#0d1420', '#22304a') : lg(c, 0, 0, 0, y, '#3a2417', '#8a5227', '#c98a45'); c.fillRect(0, 0, W, y + 1);
  if (night) { for (let i = 0; i < 26; i++) disc(c, (i * 97) % W, (i * 53) % (y - 20), i % 5 ? 0.6 : 1, 'rgba(240,235,215,0.55)'); }
  else disc(c, o.sun ?? 352, y - 12, 13, 'rgba(255,214,140,0.55)');
  // far trees
  c.fillStyle = night ? '#0f1622' : '#5a3719'; c.beginPath(); c.moveTo(0, y + 1); for (let x = 0; x <= W; x += 11) c.lineTo(x, y - 4 - 5 * Math.abs(Math.sin(x * 0.041 + 1) + 0.5 * Math.sin(x * 0.13))); c.lineTo(W, y + 1); c.closePath(); c.fill();
  c.fillStyle = night ? lg(c, 0, y, 0, H, '#2a2a2c', '#141417') : lg(c, 0, y, 0, H, '#7a5229', '#432a14'); c.fillRect(0, y, W, H - y);
  c.fillStyle = 'rgba(0,0,0,0.16)'; for (let i = 0; i < 40; i++) c.fillRect((i * 83) % W, y + 5 + ((i * 37) % (H - y)), 5 + (i % 4) * 4, 1);
}
// packed earth seen from above (the prints lie in it)
export function earth(c, w, h, rnd, o = {}) {
  const T = { dust: ['#a5794a', '#7f5830'], mud: ['#6f5236', '#4b3622'], sand: ['#bd9560', '#93703f'], night: ['#4b4a50', '#2d2c33'] }[o.ground || 'dust'];
  c.fillStyle = rg(c, w * 0.42, h * 0.35, w * 0.8, T[0], T[1]); c.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) { const x = rnd() * w, y = rnd() * h, r = 0.5 + rnd() * 1.4; disc(c, x + 0.6, y + 0.7, r, 'rgba(30,16,6,0.35)'); disc(c, x, y, r, rnd() > 0.5 ? 'rgba(255,226,176,0.35)' : 'rgba(90,60,32,0.5)'); }
  for (let i = 0; i < 5; i++) { const x = rnd() * w, y = rnd() * h; line(c, [[x, y], [x + 6 + rnd() * 12, y + rnd() * 4 - 2]], 0.8, 'rgba(50,28,12,0.25)'); }
}

const WOOD = ['#8a5a2e', '#5d3a1b', '#3a2310'];
export const wood = (c, x0, y0, x1, y1) => lg(c, x0, y0, x1, y1, '#a87440', WOOD[1], WOOD[2]);
// a spoked wheel from the front (hub: false = the hub open, the axle shows through it)
export function wheel(c, x, y, r, rot = 0, o = {}) {
  c.save(); c.translate(x, y);
  c.beginPath(); c.arc(0, 0, r, 0, 7); c.arc(0, 0, r * 0.84, 0, 7, true); c.fillStyle = lg(c, -r, -r, r, r, '#a06a38', '#6b431f', '#3d2511'); c.fill();
  c.lineWidth = r * 0.035; c.strokeStyle = '#2a180a'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, r * 0.84, 0, 7); c.stroke();
  c.strokeStyle = 'rgba(217,164,65,0.55)'; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, r * 0.92, 0, 7); c.stroke();
  const n = o.spokes || 12;
  for (let i = 0; i < n; i++) { c.save(); c.rotate(rot + (i / n) * Math.PI * 2); shape(c, [[r * 0.2, -r * 0.045], [r * 0.85, -r * 0.03], [r * 0.85, r * 0.03], [r * 0.2, r * 0.045]], i % 2 ? '#7d5128' : '#94622f', '#2f1c0c', 0.6); if (o.crack === i) line(c, [[r * 0.44, -r * 0.05], [r * 0.5, r * 0.0], [r * 0.47, r * 0.05]], 1.6, '#120a04'); c.restore(); }
  c.beginPath(); c.arc(0, 0, r * 0.25, 0, 7); if (o.hole) c.arc(0, 0, r * 0.13, 0, 7, true); c.fillStyle = rg(c, -r * 0.06, -r * 0.08, r * 0.3, '#c08a4c', '#7a4d24', '#4b2d13'); c.fill(); c.strokeStyle = '#25150a'; c.lineWidth = 1.2; c.stroke();
  c.beginPath(); c.arc(0, 0, r * 0.2, 0, 7); c.strokeStyle = GOLD; c.lineWidth = r * 0.03; c.stroke();
  if (!o.hole) disc(c, 0, 0, r * 0.1, '#2b1a0c');
  c.restore();
}
// a fist holding something, from the back of the hand; s: size, a: angle
export function fist(c, x, y, s, a = 0, skin = '#b17a4b') {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s);
  blob(c, [[-7, -5], [3, -7], [8, -3], [8, 4], [2, 7], [-7, 5]], skin, 'rgba(50,25,10,0.7)', 0.8);
  for (let i = 0; i < 3; i++) line(c, [[3.5, -3.4 + i * 3.2], [8, -3.2 + i * 3.2]], 0.8, 'rgba(60,30,12,0.65)');
  line(c, [[-4, -5], [2, -3.2], [3, 0]], 1, 'rgba(60,30,12,0.5)'); c.restore();
}
export function arm(c, x0, y0, x1, y1, w0, w1, skin = '#b17a4b') { const a0 = Math.atan2(y1 - y0, x1 - x0), nx = Math.sin(a0) * (Math.cos(a0) > 0 ? 1 : -1), ny = -Math.abs(Math.cos(a0)); x0 -= Math.cos(a0) * 70; y0 -= Math.sin(a0) * 70; w0 *= 1.2; limb(c, x0, y0, x1, y1, w0, w1, lg(c, x1 + nx * w0, y1 + ny * w0, x1 - nx * w0, y1 - ny * w0, mixC(skin, '#ffd9a8', 0.35), skin, mixC(skin, '#2a1408', 0.45))); const t = 0.8; const x = lerp(x0, x1, t), y = lerp(y0, y1, t), a = a0 + Math.PI / 2, w = lerp(w0, w1, t); line(c, [[x - Math.cos(a) * w, y - Math.sin(a) * w], [x + Math.cos(a) * w, y + Math.sin(a) * w]], 2.4, GOLD, 'butt'); }

// a man from the side in a dhoti.  P: hip and neck, the hands, the feet, all in the stage; face: 1 looks right, -1 left
export function man(c, P, o = {}) {
  const f = P.face || 1, skin = o.skin || '#b0784a', dark = o.dark || '#7d5130', cloth = o.cloth || '#e6d6b4', hair = '#1d130c', k = o.k || 1;
  const arm2 = (h, col, bend) => { const s = P.neck, sh = [s[0] - f * 1 * k, s[1] + 6 * k], e = joint(sh[0], sh[1], h[0], h[1], 19 * k, 18 * k, bend); limb(c, sh[0], sh[1], e[0], e[1], 5.2 * k, 3.9 * k, col); limb(c, e[0], e[1], h[0], h[1], 3.9 * k, 2.8 * k, col); disc(c, h[0], h[1], 3.5 * k, col); };
  const leg = (t, col, cl) => { const e = joint(P.hip[0], P.hip[1], t[0], t[1] - 3 * k, 27 * k, 27 * k, -f); limb(c, P.hip[0], P.hip[1], e[0], e[1], 7.6 * k, 5.4 * k, col); limb(c, e[0], e[1], t[0], t[1] - 3 * k, 5.2 * k, 3.1 * k, col);
    oval(c, t[0] + f * 3.4 * k, t[1] - 1.6 * k, 6.4 * k, 2.5 * k, 0, col);
    const m = [lerp(P.hip[0], e[0], 0.72), lerp(P.hip[1], e[1], 0.72)]; limb(c, P.hip[0], P.hip[1], m[0], m[1], 8.8 * k, 7 * k, cl); };
  arm2(P.handB, dark, f * (P.elbow ?? 1)); leg(P.footB, dark, o.clothDark || '#b9a67e');
  // the trunk
  const h = P.hip, n = P.neck, a = Math.atan2(n[1] - h[1], n[0] - h[0]), px = Math.cos(a + Math.PI / 2), py = Math.sin(a + Math.PI / 2), w = f;
  blob(c, [[h[0] + px * 7 * k, h[1] + py * 7 * k], [lerp(h[0], n[0], 0.5) + px * 7.4 * k, lerp(h[1], n[1], 0.5) + py * 7.4 * k], [n[0] + px * 10 * k, n[1] + py * 10 * k + 3 * k], [n[0], n[1] - 1 * k], [n[0] - px * 10 * k, n[1] - py * 10 * k + 3 * k], [lerp(h[0], n[0], 0.5) - px * 7.8 * k, lerp(h[1], n[1], 0.5) - py * 7.8 * k], [h[0] - px * 7 * k, h[1] - py * 7 * k]], lg(c, n[0] - 12, n[1], n[0] + 12, n[1], w > 0 ? dark : '#c78f5c', skin, w > 0 ? '#c78f5c' : dark));
  leg(P.footF, skin, cloth);
  oval(c, h[0], h[1], 9.4 * k, 8 * k, a, cloth); line(c, [[h[0] + px * 8.6 * k - Math.cos(a) * -5 * k, h[1] + py * 8.6 * k + Math.sin(a) * 5 * k], [h[0] - px * 8.6 * k + Math.cos(a) * 5 * k, h[1] - py * 8.6 * k + Math.sin(a) * 5 * k]], 2.6 * k, o.sash || GOLD);
  // the head
  const hd = P.head || [n[0] + f * 5 * k, n[1] - 10 * k]; limb(c, n[0], n[1] + 2 * k, hd[0] - f * 1.5 * k, hd[1] + 3 * k, 4.4 * k, 4 * k, skin);
  oval(c, hd[0], hd[1], 7 * k, 8 * k, f * 0.12, skin); c.beginPath(); c.ellipse(hd[0] - f * 1.6 * k, hd[1] - 1.8 * k, 7.6 * k, 7.6 * k, 0, f > 0 ? Math.PI * 0.62 : -Math.PI * 0.55, f > 0 ? Math.PI * 1.55 : Math.PI * 0.38); c.fillStyle = hair; c.fill(); disc(c, hd[0] - f * 5.6 * k, hd[1] - 7.6 * k, 3.7 * k, hair);
  oval(c, hd[0] + f * 6.6 * k, hd[1] + 0.8 * k, 1.8 * k, 1.4 * k, 0, skin); disc(c, hd[0] + f * 3.6 * k, hd[1] - 1.4 * k, 0.95 * k, '#160d06'); line(c, [[hd[0] + f * 2 * k, hd[1] - 3.4 * k], [hd[0] + f * 5.2 * k, hd[1] - 3.5 * k]], 1.1 * k, hair); if (o.beard !== false) line(c, [[hd[0] + f * 6.4 * k, hd[1] + 3 * k], [hd[0] + f * 3 * k, hd[1] + 3.6 * k]], 1.6 * k, hair);
  arm2(P.handF, skin, f * (P.elbow ?? 1));
}

// the head and neck of a horse from the side; o.up 0..1 (0 grazing calm, 1 thrown up), o.ear 0..1, looks to the left (face -1)
export function horse(c, x, y, k, o = {}) {
  const u = o.up || 0, f = o.face || -1, col = o.col || '#7b4a26', d = o.dark || '#4c2b13', mane = '#1c110a';
  c.save(); c.translate(x, y); c.scale(-f * k, k);          // drawn looking left
  // the neck, from the chest at (46, 62) up to the poll
  const px = lerp(-2, 10, u), py = lerp(-14, -44, u);
  blob(c, [[70, 78], [74, 20], [px + 34, py + 2], [px + 14, py - 8], [px, py + 2], [px + 4, py + 22], [22, 34], [30, 74]], lg(c, 0, py, 40, 70, col, col, d));
  // the mane
  c.beginPath(); c.moveTo(px + 8, py - 8); c.quadraticCurveTo(px + 40, py - 10, 78, 24); c.lineTo(70, 34); for (let i = 5; i >= 0; i--) { const t = i / 6, mx = lerp(px + 10, 70, t), my = lerp(py, 30, t * t * 0.7 + t * 0.3); c.lineTo(mx + 2, my + 10); c.lineTo(mx - 3, my + 1); } c.closePath(); c.fillStyle = mane; c.fill();
  // the head
  c.save(); c.translate(px + 8, py + 4); c.rotate(lerp(0.12, 0.62, u));
  const e = o.ear ?? u;
  shape(c, [[-2, -6], [lerp(12, 2, e), lerp(-13, -23, e)], [7, -4]], d);
  blob(c, [[8, -8], [-10, -7], [-34, 6], [-48, 13], [-50, 21], [-44, 27], [-34, 24], [-16, 19], [2, 20], [12, 8]], lg(c, 0, -8, -8, 26, '#94602f', col, d));
  shape(c, [[2, -7], [lerp(16, 6, e), lerp(-15, -26, e)], [11, -4]], col, d, 0.7);
  disc(c, -14, 3, 2.9, '#120a05'); disc(c, -15, 2, 0.9, 'rgba(255,240,210,0.9)'); if (u > 0.5) { c.beginPath(); c.arc(-14, 3, 3.7, 0, 7); c.strokeStyle = 'rgba(245,235,215,0.8)'; c.lineWidth = 1; c.stroke(); }
  oval(c, -45, 17, 2.4, 1.8 + u, 0.5, '#1a0f08'); line(c, [[-47, 24], [-38, 22]], 1.1, '#2a170a');
  if (o.halter !== false) { line(c, [[-28, 2], [-26, 23]], 2.2, GOLD); line(c, [[-27, 12], [5, 4], [4, -7]], 2, GOLD); disc(c, -27, 12, 2.4, '#f0c96a'); }
  c.restore(); c.restore();
}
// where the halter's ring of horse() is in the stage
export function halterAt(x, y, k, u, face = -1) { const px = lerp(-2, 10, u) + 8, py = lerp(-14, -44, u) + 4, a = lerp(0.12, 0.62, u); return [x + -face * k * (px + Math.cos(a) * -27 - Math.sin(a) * 12), y + k * (py + Math.sin(a) * -27 + Math.cos(a) * 12)]; }

// ---- the gauge: a gold band on a thin pillar and a mark that moves; v 0..1, lo..hi the band
export function gauge(c, x, y, h, v, lo, hi, o = {}) {
  const Y = (t) => y + h * (1 - t);
  c.fillStyle = 'rgba(10,6,3,0.72)'; c.beginPath(); c.roundRect(x - 8, y - 6, 16, h + 12, 8); c.fill(); c.strokeStyle = 'rgba(217,164,65,0.55)'; c.lineWidth = 1; c.stroke();
  c.fillStyle = 'rgba(241,227,196,0.16)'; c.fillRect(x - 2, y, 4, h);
  const inside = v >= lo && v <= hi;
  c.fillStyle = inside ? '#ffd873' : GOLD; c.beginPath(); c.roundRect(x - 5, Y(hi), 10, Y(lo) - Y(hi), 3); c.fill(); if (inside) { c.shadowColor = '#ffd873'; c.shadowBlur = 10; c.fill(); c.shadowBlur = 0; }
  const p = Y(clamp(v)); const s = o.side || 1; shape(c, [[x + s * 7, p], [x + s * 18, p - 6.5], [x + s * 18, p + 6.5]], CREAM, INK, 1); line(c, [[x - 6, p], [x + 6, p]], 2, CREAM, 'butt');
}
export function sparks(c, x, y, t, n = 9, col = '#ffcf6a') { for (let i = 0; i < n; i++) { const a = -Math.PI * (0.08 + 0.84 * ((i * 0.618) % 1)), r = t * (60 + (i * 37) % 50), yy = y + Math.sin(a) * r + 90 * t * t; disc(c, x + Math.cos(a) * r, yy, 1.8 * (1 - clamp(t * 2.2)), col); } }
export function puff(c, x, y, t, r = 16, col = '190,160,120') { for (let i = 0; i < 5; i++) { const a = i * 1.3; disc(c, x + Math.cos(a) * r * t * 1.4, y - Math.abs(Math.sin(a)) * r * t, r * 0.45 * (0.4 + t), `rgba(${col},${0.35 * (1 - clamp(t))})`); } }
