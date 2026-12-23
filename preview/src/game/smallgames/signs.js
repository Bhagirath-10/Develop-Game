// The little pictures one chooses from (pick.js): prints in the dust, ruts, pins, straps, wheels, water, voices, what lies
// on a field.  Each draws on a card of 132 x 100 units.
import { GOLD, CREAM, clamp, lerp, lg, rg, disc, oval, line, shape, blob, limb, earth, wheel, seeded, wood } from './art.js';
export const CW = 132, CH = 100;

// one print, pointing up, about 20 units long; the hollow is dark, its far edge catches the light
const HOLLOW = {
  deer: (c) => { for (const s of [-1, 1]) blob(c, [[s * 1.2, -10], [s * 5.5, -2], [s * 5.6, 5], [s * 3, 8], [s * 1, 5]], c.fillStyle); },
  cow: (c) => { for (const s of [-1, 1]) blob(c, [[s * 1.4, -9], [s * 7, -9], [s * 10.5, -1], [s * 9, 8], [s * 3, 10], [s * 1.5, 4]], c.fillStyle); },
  horse: (c) => { c.beginPath(); c.ellipse(0, 0, 9.5, 10.5, 0, 0, 7); c.moveTo(0, -1.5); c.lineTo(3.6, 11); c.lineTo(-3.6, 11); c.closePath(); c.fill('evenodd'); },
  dog: (c) => { blob(c, [[-6, 6], [-4, 0], [0, -1.5], [4, 0], [6, 6], [0, 8]], c.fillStyle); for (const [x, y] of [[-6.6, -3], [-2.6, -8], [2.6, -8], [6.6, -3]]) { oval(c, x, y, 2, 3, x * 0.04, c.fillStyle); shape(c, [[x * 1.05 - 0.9, y - 4], [x * 1.12, y - 7.4], [x * 1.05 + 0.9, y - 4]], c.fillStyle); } },
  cat: (c) => { blob(c, [[-7.5, 7], [-5.5, 0], [0, -2], [5.5, 0], [7.5, 7], [3, 9], [0, 7.5], [-3, 9]], c.fillStyle); for (const [x, y] of [[-8, -3.4], [-3.2, -8], [3.2, -8], [8, -3.4]]) oval(c, x, y, 2.7, 3.2, 0, c.fillStyle); },
  man: (c, side) => { const s = side; blob(c, [[-4.6 * s, 11], [4 * s, 12], [3.4 * s, 4], [6 * s, -5], [2 * s, -9], [-5.6 * s, -7], [-3 * s, 1]], c.fillStyle); [[-5 * s, -10.4, 2.3], [-1.4 * s, -12, 1.7], [1.5 * s, -11.6, 1.5], [4 * s, -10.2, 1.4], [6.2 * s, -7.8, 1.2]].forEach(([x, y, r]) => disc(c, x, y, r, c.fillStyle)); },
  shod: (c, side) => { const s = side; blob(c, [[-5 * s, 13], [5 * s, 13], [4 * s, 3], [7 * s, -6], [3 * s, -13], [-5 * s, -12], [-5 * s, 0]], c.fillStyle); },
  bird: (c) => { for (const a of [-0.7, 0, 0.7]) line(c, [[0, 6], [Math.sin(a) * 14, 6 - Math.cos(a) * 14]], 2.4, c.fillStyle); line(c, [[0, 6], [0, 11]], 2, c.fillStyle); },
};
export function print(c, kind, x, y, a, s, o = {}) {
  const old = o.old || 0, deep = o.deep || 0, side = o.side || 1, dark = (0.42 + 0.34 * deep) * (1 - 0.62 * old);
  c.save(); c.translate(x, y); c.rotate(a);
  c.save(); c.translate(1.1 + deep, 1.6 + deep); c.scale(s * (1.04 + 0.06 * deep), s * (1.04 + 0.06 * deep)); c.fillStyle = `rgba(255,226,170,${0.5 * (1 - old * 0.85)})`; HOLLOW[kind](c, side); c.restore();
  c.save(); c.scale(s, s); if (old > 0.3) { c.shadowColor = `rgba(50,28,10,${dark})`; c.shadowBlur = 5 * old; } c.fillStyle = `rgba(42,22,8,${dark})`; HOLLOW[kind](c, side); c.shadowBlur = 0; if (deep) { c.scale(0.72, 0.72); c.fillStyle = 'rgba(20,9,2,0.5)'; HOLLOW[kind](c, side); } c.restore();
  c.restore();
}
function litter(c, rnd, n) { for (let i = 0; i < n; i++) { const x = 18 + rnd() * 96, y = 14 + rnd() * 72, a = rnd() * 6; c.save(); c.translate(x, y); c.rotate(a); blob(c, [[-6, 0], [0, -2.6], [7, 0], [0, 2.6]], rnd() > 0.5 ? '#8a6a2c' : '#6d4a22', 'rgba(30,16,6,0.6)', 0.6); line(c, [[-6, 0], [6, 0]], 0.6, 'rgba(30,16,6,0.5)'); c.restore(); } }
const SIZE = { deer: 0.98, fawn: 0.6, cow: 1.05, horse: 1.1, dog: 0.95, cat: 1.05, man: 0.95, child: 0.6, shod: 0.92, bird: 1 };
// a trail through the card.  o: kind, old, deep, down (toward you), gap (the length of a step), lame, two, many, fawn, rider, run, rnd
function trail(c, o, rnd) {
  const flip = o.down ? Math.PI : 0, kind = o.kind === 'fawn' ? 'deer' : o.kind === 'child' ? 'man' : o.kind, s = SIZE[o.kind] * (o.size || 1), gap = o.gap || 25, lean = (o.lean ?? 0.32);
  const row = (x0, w, k = kind, sz = s, n = 6, off = 0, more = {}) => { for (let i = 0; i < n; i++) { const t = i * gap + off - 14, x = x0 + t * lean, y = CH + 6 - t, sd = i % 2 ? 1 : -1; if (y < 8 || y > CH - 8) continue; const soft = o.lame && sd < 0; const j = o.run ? 0 : (rnd() - 0.5) * 2; print(c, k, x + sd * w + j, y + (o.lame && sd < 0 ? 7 : 0), Math.atan(lean) + flip + (kind === 'man' || kind === 'shod' ? sd * 0.12 : 0), sz * (soft ? 0.84 : 1), { old: soft ? Math.max(0.72, o.old || 0) : o.old, deep: o.deep || 0, side: sd * (o.down ? -1 : 1), ...more }); } };
  if (o.many) { row(12, 7, kind, s, 6, 4); row(48, 7, kind, s, 6, 15); row(82, 7, kind, s, 6, 9); return; }
  if (o.rider) { row(16, 7, 'cow', SIZE.cow, 6, 3); row(74, 7, 'cow', SIZE.cow, 6, 14); row(44, 7, 'horse', SIZE.horse, 6, 9, { deep: 0.7 }); return; }
  if (o.herd) { row(20, 7, 'cow', SIZE.cow, 6, 3); row(70, 7, 'cow', SIZE.cow, 6, 14); return; }
  if (o.two) { row(26, 8, kind, s, 6, 4); row(66, 8, kind, s, 6, 14); return; }
  row(48, o.run ? 5 : 8.5);
  if (o.fawn) row(80, 5, 'deer', SIZE.fawn, 7, 9);
}
function rut(c, x, w, o, rnd, wave = 0) {
  const lean = 0.32, old = o.old || 0, deep = o.deep || 0; const pts = []; for (let i = 0; i <= 14; i++) { const t = (i / 14) * (CH + 20) - 10; pts.push([x + t * lean + Math.sin(t * 0.11) * wave + (rnd() - 0.5) * (old * 2.4), CH - t]); }
  line(c, pts.map(([a, b]) => [a + w * 0.45 + 1.2, b + 1]), 2 + deep * 1.6, `rgba(255,226,170,${0.5 * (1 - old * 0.8)})`, 'butt'); line(c, pts, w, `rgba(42,22,8,${(0.36 + 0.36 * deep) * (1 - 0.6 * old)})`, 'butt'); if (deep) line(c, pts, w * 0.5, 'rgba(18,8,2,0.5)', 'butt');
}

const ART = {
  // a trail of feet
  feet(c, o, rnd) { trail(c, o, rnd); },
  // the two ruts of wheels, with the team's hooves between them
  ruts(c, o, rnd) { const w = o.broad ? 12 : 4.5, d = o.broad ? 32 : 24; rut(c, 48 - d, w, o, rnd); rut(c, 48 + d, w, o, rnd); if (o.team) trail(c, { ...o, kind: o.team, deep: 0, size: 0.72, gap: 22 }, rnd); },
  furrow(c, o, rnd) { trail(c, { ...o, kind: 'man', lean: 0.32 }, rnd); rut(c, 76, 10, { ...o, deep: 0.8 }, rnd); },
  winding(c, o, rnd) { trail(c, { ...o, kind: 'man' }, rnd); rut(c, 74, 5, o, rnd, 8); },
  dots(c, o, rnd) { trail(c, { ...o, kind: 'man' }, rnd); for (let i = 0; i < 5; i++) { const t = i * 24 + 4; oval(c, 78 + t * 0.32, CH - t, 2.8, 3.2, 0, `rgba(42,22,8,${0.7 * (1 - (o.old || 0) * 0.6)})`); } },
  // the last step of a false trail: three good ones, then this one in a ring
  step(c, o) { const L = 0.32, a = Math.atan(L), at = (i) => { const t = 10 + i * 24; return [40 + t * L + (i % 2 ? 7 : -7), CH - t]; }; for (let i = 0; i < 3; i++) print(c, 'deer', ...at(i), a, 0.98, { deep: 0.2 }); const p = at(3); const q = o.far ? [p[0] - 34, p[1] + 6] : o.same ? [p[0] - 14 - 1, p[1]] : p; print(c, o.kind || 'deer', q[0], q[1], a + (o.back ? Math.PI : 0), 0.98, { deep: 0.2 }); c.beginPath(); c.arc(q[0], q[1], 15, 0, 7); c.strokeStyle = GOLD; c.lineWidth = 2; c.setLineDash([4, 3]); c.stroke(); c.setLineDash([]); },
  // a pin in its hub; the cart is rocked every second and a half, and a loose one shakes
  pin(c, o, rnd, t) {
    c.fillStyle = lg(c, 0, 0, 0, CH, '#3b2616', '#20130a'); c.fillRect(0, 0, CW, CH); const q = (t % 1.5) / 1.5, rock = q < 0.45 ? Math.sin((q / 0.45) * Math.PI * 4) * (1 - q / 0.45) : 0; const cx = 66 + rock * 2.4, cy = 58;
    wheel(c, cx, cy, 86, 0.26 + rock * 0.02, { spokes: 12 }); disc(c, cx, cy, 25, '#2a180a'); disc(c, cx, cy, 23, rg(c, cx - 6, cy - 7, 28, '#c08a4c', '#7a4d24', '#4b2d13')); disc(c, cx, cy, 13, '#5d3a1b'); disc(c, cx, cy, 11.4, rg(c, cx - 3, cy - 3, 14, '#b9804a', '#6b431f'));
    const late = q > 0.03 && q < 0.75 ? Math.sin((q / 0.72) * Math.PI * 7) * (1 - q / 0.75) : 0, sh = o.loose ? late * o.loose : rock * 0.5; c.save(); c.translate(cx + sh * 0.7, cy - 13 + (o.loose ? -1.5 - Math.abs(late) * o.loose * 0.7 : 0)); c.rotate(o.loose ? late * o.loose * 0.045 : 0); if (o.loose) oval(c, 0, 9, 6.4, 2.6, 0, '#0f0703');
    shape(c, [[-4, -8], [4, -8], [3, 30], [-3, 30]], lg(c, -4, 0, 4, 0, '#e4bd75', '#9a6c28', '#5e3f14'), '#22130a', 0.8); c.beginPath(); c.roundRect(-9, -16, 18, 9, 3); c.fillStyle = lg(c, -9, 0, 9, 0, '#ffe0a0', '#c48a34', '#7e551c'); c.fill(); c.strokeStyle = '#22130a'; c.stroke(); c.restore();
  },
  strap(c, o, rnd) {
    c.fillStyle = lg(c, 0, 0, 0, CH, '#4a3826', '#261a10'); c.fillRect(0, 0, CW, CH); for (let i = 0; i < 60; i++) line(c, [[rnd() * CW, rnd() * CH], [rnd() * CW * 0.02 + rnd() * CW, rnd() * CH]].map((p, k, a) => (k ? [a[0][0] + 7, a[0][1] + 2] : p)), 0.8, 'rgba(220,180,130,0.1)');
    const y = 52, worn = o.worn, d = '#6b4527'; line(c, [[-6, y + 8], [CW + 6, y - 8]], 34, '#160c06', 'butt'); if (!worn) line(c, [[-6, y + 8], [CW + 6, y - 8]], 30, d, 'butt'); else { shape(c, [[-6, y - 7], [52, y - 13], [50, y - 7], [58, y - 5], [51, y + 1], [60, y + 5], [52, y + 9], [54, y + 17], [-6, y + 23]], d); shape(c, [[CW + 6, y - 23], [66, y - 15], [71, y - 9], [64, y - 5], [72, y + 1], [66, y + 5], [70, y + 14], [CW + 6, y + 7]], d); line(c, [[48, y + 7], [74, y + 4]], 5, '#8a5c33'); line(c, [[50, y - 6], [72, y - 9]], 1.4, '#a87440'); line(c, [[52, y + 13], [66, y + 9]], 1.2, '#a87440'); }
    for (let i = 0; i < 12; i++) { const x = 4 + i * 11.4; if (worn && x > 42 && x < 82) continue; for (const s of [-1, 1]) line(c, [[x, y + 7.4 - x * 0.12 + s * 11], [x + 5, y + 6.8 - x * 0.12 + s * 11]], 1.6, '#d9b06a'); } if (!worn && o.seam) line(c, [[60, y - 12], [62, y + 12]], 1, 'rgba(20,10,4,0.5)');
  },
  spoke(c, o) { c.fillStyle = lg(c, 0, 0, 0, CH, '#8a5a2e', '#4a2d15'); c.fillRect(0, 0, CW, CH); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(0, 88, CW, 12); wheel(c, 66, 49, 44, 0.13 + (o.rot || 0), { crack: o.crack }); },
  // water over a ford
  ford(c, o, rnd, t) {
    const deep = o.water; c.fillStyle = lg(c, 0, 0, 0, CH, deep ? '#1d3f45' : '#6f8d7c', deep ? '#0c2329' : '#a59a6e'); c.fillRect(0, 0, CW, CH);
    if (!deep) for (let i = 0; i < 24; i++) { const x = rnd() * CW, y = rnd() * CH, r = 3 + rnd() * 6; oval(c, x, y, r, r * 0.65, rnd() * 3, `rgba(${90 + rnd() * 60 | 0},${78 + rnd() * 40 | 0},50,0.55)`); }
    for (let i = 0; i < (deep ? 4 : 13); i++) { const y = 8 + ((i * 29) % 88), x = ((i * 47 + t * (deep ? 6 : 26)) % (CW + 50)) - 40, l = deep ? 34 : 17; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y - (deep ? 2 : 5), x + l, y); c.lineWidth = deep ? 1 : 1.8; c.strokeStyle = deep ? 'rgba(170,210,205,0.28)' : 'rgba(255,250,228,0.75)'; c.stroke(); }
    if (deep) { c.beginPath(); c.arc(70 + Math.sin(t) * 3, 52, 11, t * 1.6, t * 1.6 + 4.6); c.strokeStyle = 'rgba(170,210,205,0.3)'; c.lineWidth = 1.4; c.stroke(); } else for (const [x, y] of [[34, 60], [92, 34]]) { oval(c, x, y, 11, 7, 0, '#8d8068'); oval(c, x - 2, y - 2, 6, 3, 0, 'rgba(255,245,215,0.4)'); c.beginPath(); c.ellipse(x, y + 5, 14, 5, 0, 0.2, 2.9); c.strokeStyle = 'rgba(255,250,228,0.8)'; c.lineWidth = 1.4; c.stroke(); }
    if (o.pole !== undefined) { const d = deep ? 46 : 12; line(c, [[66, -4], [66, 56]], 5, '#6b431f'); line(c, [[66, 56 - d], [66, 56]], 5, deep ? 'rgba(180,215,210,0.9)' : 'rgba(255,250,228,0.9)'); oval(c, 66, 56, 9, 3, 0, 'rgba(255,250,228,0.5)'); }
  },
  // the dark bank; a man's long call or the quick chatter of frogs, as waves in the air
  voice(c, o, rnd, t) {
    c.fillStyle = lg(c, 0, 0, 0, CH, '#1d2a42', '#2f3c55', '#12171f'); c.fillRect(0, 0, CW, CH); for (let i = 0; i < 9; i++) disc(c, rnd() * CW, rnd() * 34, 0.7, 'rgba(240,235,215,0.6)'); c.fillStyle = '#0e1319'; c.fillRect(0, 70, CW, 30); line(c, [[0, 84], [CW, 84]], 1, 'rgba(150,180,210,0.25)');
    if (o.place === 0) for (let i = 0; i < 16; i++) line(c, [[8 + i * 7.6, 92], [12 + i * 7.6 + Math.sin(t + i) * 1.6, 40 + (i * 13) % 22]], 1.8, '#0a0e13'); else if (o.place === 1) { shape(c, [[0, 74], [30, 52], [64, 60], [100, 46], [CW, 62], [CW, 100], [0, 100]], '#0a0e13'); } else { c.save(); c.globalAlpha = 0.95; wheel(c, 88, 70, 26, 0.4); c.restore(); line(c, [[22, 80], [90, 62]], 6, '#0a0e13'); }
    const x = 66, y = 66; if (o.man) { const q = (t % 2.1) / 2.1; for (let i = 0; i < 3; i++) { const r = q * 60 - i * 12; if (r < 4) continue; c.beginPath(); c.arc(x, y, r, Math.PI * 1.12, Math.PI * 1.88); c.lineWidth = 3.4; c.strokeStyle = `rgba(255,216,115,${0.95 * clamp(1.15 - q)})`; c.stroke(); } }
    else for (let k = 0; k < 3; k++) { const q = ((t * 2.3 + k * 0.37 + (o.place || 0) * 0.2) % 1), xx = 36 + k * 30, yy = 74 - (k % 2) * 6; for (let i = 0; i < 2; i++) { const r = 4 + q * 11 - i * 4; if (r < 2) continue; c.beginPath(); c.arc(xx, yy, r, Math.PI * 1.2, Math.PI * 1.8); c.lineWidth = 1.6; c.strokeStyle = `rgba(170,215,170,${0.85 * (1 - q)})`; c.stroke(); } }
  },
  // what lies on the field south of the camp
  field(c, o, rnd) {
    c.fillStyle = lg(c, 0, 0, 0, CH, '#c08a52', '#8a5a31', '#5b3a1e'); c.fillRect(0, 0, CW, CH); for (let i = 0; i < 26; i++) line(c, [[rnd() * CW, 40 + rnd() * 60], [0, 0]].map((p, k, a) => (k ? [a[0][0] + 5, a[0][1] - 4] : p)), 1, 'rgba(60,36,14,0.35)');
    const mud = (y) => { blob(c, [[0, 104], [6, y + 4], [36, y - 3], [66, y + 3], [98, y - 3], [128, y + 5], [134, 104]], '#6b4525'); line(c, [[34, y + 1], [98, y + 1]], 1.4, 'rgba(255,214,150,0.35)'); };
    if (o.what === 'sunk') { wheel(c, 66, 62, 42, 0.1); mud(66); for (const [x, s] of [[34, 1], [98, -1]]) line(c, [[x, 76], [x + s * 9, 72]], 2, 'rgba(30,14,4,0.6)'); }
    else if (o.what === 'flat') { c.save(); c.translate(66, 64); c.scale(1, 0.42); wheel(c, 0, 0, 50, 0.2); c.restore(); }
    else if (o.what === 'broken') { c.save(); c.beginPath(); c.rect(0, 0, 60, 100); c.clip(); wheel(c, 62, 58, 38, 0.2); c.restore(); line(c, [[78, 82], [112, 72]], 5, '#7d5128'); line(c, [[72, 66], [98, 88]], 5, '#94622f'); mud(86); }
    else if (o.what === 'bow') { c.beginPath(); c.moveTo(18, 78); c.quadraticCurveTo(26, 40, 60, 46); c.lineWidth = 6; c.strokeStyle = '#3a2310'; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = GOLD; c.stroke(); c.beginPath(); c.moveTo(72, 58); c.quadraticCurveTo(98, 60, 116, 30); c.lineWidth = 6; c.strokeStyle = '#3a2310'; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = GOLD; c.stroke(); line(c, [[18, 78], [50, 84], [80, 74], [116, 30]], 1.2, CREAM); line(c, [[58, 46], [64, 51]], 2, CREAM); line(c, [[72, 58], [67, 53]], 2, CREAM); }
    else if (o.what === 'whole') { c.beginPath(); c.moveTo(18, 74); c.quadraticCurveTo(64, 10, 116, 62); c.lineWidth = 6; c.strokeStyle = '#3a2310'; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#8a5a2e'; c.stroke(); line(c, [[18, 74], [116, 62]], 1.2, CREAM); }
    else if (o.what === 'spear') { line(c, [[14, 84], [62, 58]], 4.4, '#6b431f'); line(c, [[70, 60], [104, 34]], 4.4, '#6b431f'); shape(c, [[100, 40], [122, 20], [107, 32]], '#d8d2c6', '#201812', 1); }
    else { // a banner on its broken pole
      line(c, [[24, 96], [40, 8]], 5, '#3a2310'); line(c, [[24, 96], [40, 8]], 2.6, '#8a5a2e'); blob(c, [[36, 14], [74, 8], [118, 20], [112, 46], [116, 64], [74, 60], [32, 66]], { rope: '#e8d6ae', altar: '#8d2f22', palm: '#ded3bb' }[o.what], '#22130a', 1.2);
      if (o.what === 'rope') { c.lineWidth = 6; c.strokeStyle = '#5e3f14'; c.beginPath(); c.ellipse(72, 37, 20, 13, 0.1, 0, 7); c.stroke(); c.lineWidth = 3.6; c.strokeStyle = '#d99b2e'; c.stroke(); line(c, [[88, 45], [102, 54]], 5, '#5e3f14'); line(c, [[88, 45], [102, 54]], 3, '#d99b2e'); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; line(c, [[72 + Math.cos(a) * 18, 37 + Math.sin(a) * 11.6], [72 + Math.cos(a + 0.18) * 22, 37 + Math.sin(a + 0.18) * 14.4]], 1, '#5e3f14'); } }
      else if (o.what === 'altar') { shape(c, [[52, 54], [60, 42], [92, 42], [100, 54]], '#e3a43a', '#3a1c08', 1); shape(c, [[66, 42], [72, 24], [77, 34], [82, 20], [87, 42]], '#ffd873', '#3a1c08', 0.8); }
      else { line(c, [[76, 56], [78, 30]], 3.4, '#5a4a20'); for (let i = 0; i < 7; i++) { const a = -Math.PI + i * 0.52; c.beginPath(); c.moveTo(78, 30); c.quadraticCurveTo(78 + Math.cos(a) * 10, 22 + Math.sin(a) * 9, 78 + Math.cos(a) * 19, 31 + Math.sin(a) * 11); c.lineWidth = 2.6; c.strokeStyle = '#4e6b2a'; c.stroke(); } }
    }
  },
};
export const MOVES = new Set(['pin', 'ford', 'voice']);          // these are drawn again every frame
// one card: o.art, o.ground, o.seed ..., t the time
export function card(c, o, t) {
  const rnd = seeded(o.seed); c.clearRect(0, 0, CW, CH);
  if (!MOVES.has(o.art) && !['strap', 'spoke', 'field'].includes(o.art)) earth(c, CW, CH, rnd, { ground: o.ground });
  ART[o.art](c, o, rnd, t); if (o.old > 0.45 && ['feet', 'ruts', 'furrow'].includes(o.art)) litter(c, rnd, o.old > 0.75 ? 4 : 2);
  void lerp; void limb; void wood;
}
