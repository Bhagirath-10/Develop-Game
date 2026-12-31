// The hills, ridges, gorges and passes of the land (plan 27, 5.2; package M5; docs/design/27/landforms.json is the plan's first list).
// Used in the page and in the land worker: no three.js here.
//
// Where they stand and how high is told by the real country: the Aravalli rocks of Matsya and the ridge of Delhi west of Indraprastha, the five hills
// of Rajgir, the hill behind Dwaraka, the spurs of Taxila, the outliers of the Siwalik, the dunes of the dry Sarasvati, the ravines of the Chambal.  In the
// Ganga's plain there is no rock: only what a great river leaves, a high wooded bank, a cut in it, an old mound of 14 to 26 m.
//
// A hill is not a cone: its foot winds, spurs and gullies run down it, its crest has saddles, one side is steep (`cliff`: the way it faces, degrees) and on one
// (`way`) a horse goes up.  It gives way to what was there before: roads, villages, towns, rivers and built tiles lie as they lay (`keep`), a road finds a gap.
// A place of a mission that lies on a hill gets a small level terrace.
//
// Heights are asked for very often.  So a hill is worked out once for squares of 250 m, at the corners of the land's finest net (1/64 km), and read from
// there; a point with no hill near costs one look into a small table.
import { vnoise, lerp } from './noise.js';

// kind: round (weathered, wooded or grassy), rock (a long broken crest, a cliff, a slope of rubble), tor (bare domes and knobs with boulders), mesa (a table cut by
// gullies), dune (a long back, a steep lee side), bank (a high bank: steep on one side, on the other the land falls away slowly)
// face: what shows where it is steep.  h m, r km (its foot), top: how much of it is flat.  look: the sign on the map (ui/map_art.js hill_*)
export const FORMS = [
  { id: 'kuru_lookout', en: "Hunters' Hill", hi: 'शिकारी टीला', look: 'wood', kind: 'round', face: 'clay', h: 32, r: 0.32, top: 0.1, cliff: 235, way: 60, pts: [[8.16, 13.12], [8.22, 13.26]] },
  { id: 'tiger_w', en: 'Tiger Gorge, west side', hi: 'बाघ घाटी, पश्चिम', look: 'wood', kind: 'bank', face: 'clay', h: 27, r: 0.12, back: 0.26, top: 0.06, cliff: 90, way: 270, pts: [[10.50, 10.84], [10.53, 11.05], [10.50, 11.24], [10.55, 11.46]] },
  { id: 'tiger_e', en: 'Tiger Gorge, east side', hi: 'बाघ घाटी, पूर्व', look: 'wood', kind: 'bank', face: 'clay', h: 32, r: 0.12, back: 0.36, top: 0.06, cliff: 270, way: 90, pts: [[10.72, 10.86], [10.75, 11.06], [10.71, 11.26], [10.75, 11.5]] },
  { id: 'tall_sal', en: 'Sal Hill', hi: 'साल पहाड़ी', look: 'wood', kind: 'round', face: 'rock', h: 46, r: 0.34, top: 0.08, cliff: 200, way: 20, pts: [[11.52, 13.28], [11.68, 13.36]] },
  { id: 'wolf_hillock', en: 'Wolf Mound', hi: 'भेड़िया टीला', look: 'grass', kind: 'round', face: 'clay', h: 18, r: 0.2, top: 0.12, cliff: 80, way: 250, pts: [[5.68, 13.04], [5.74, 13.18]] },
  { id: 'khandava_overlook', en: 'Khandava Rise', hi: 'खांडव टीला', look: 'burnt', kind: 'rock', face: 'rock', h: 27, r: 0.2, top: 0.1, cliff: 90, way: 250, pts: [[6.04, 8.84], [6.12, 8.98]] },
  { id: 'govardhana', en: 'Govardhana', hi: 'गोवर्धन', look: 'grass', kind: 'rock', face: 'rock', h: 34, r: 0.17, top: 0.1, cliff: 100, way: 10, pts: [[5.60, 1.18], [5.66, 1.36], [5.73, 1.54], [5.80, 1.78]] },
  { id: 'kshetra_view', en: 'Kurukshetra Mound', hi: 'कुरुक्षेत्र टीला', look: 'grass', kind: 'round', face: 'clay', h: 11, r: 0.14, top: 0.28, cliff: 300, way: 120, pts: [[3.04, 12.62]] },
  { id: 'dvaita_view', en: 'Dvaita Hill', hi: 'द्वैत पहाड़ी', look: 'wood', kind: 'rock', face: 'rock', h: 44, r: 0.27, top: 0.1, cliff: 215, way: 60, pts: [[4.12, 9.62], [4.22, 9.58], [4.3, 9.5]] },
  { id: 'dune_view', en: 'High Dune', hi: 'ऊँचा टीबा', look: 'sand', kind: 'dune', face: 'sand', h: 25, r: 0.2, top: 0, cliff: 60, way: 240, pts: [[0.16, 12.6], [0.22, 12.82], [0.2, 13.0], [0.34, 13.2]] },
  { id: 'raivataka', en: 'Raivataka', hi: 'रैवतक', look: 'wood', kind: 'rock', face: 'rock', h: 165, r: 0.52, top: 0.05, cliff: 200, way: 285, pts: [[20.88, 9.56], [21.06, 9.5], [21.22, 9.6], [21.36, 9.55]] },
  { id: 'vaihara', en: 'Vaihara', hi: 'वैहार', look: 'rock', kind: 'rock', face: 'rock', h: 110, r: 0.36, top: 0.05, cliff: 130, way: 230, pts: [[18.74, 14.42], [18.95, 14.66], [19.16, 14.96]] },
  { id: 'chaityaka', en: 'Chaityaka', hi: 'चैत्यक', look: 'rock', kind: 'rock', face: 'rock', h: 88, r: 0.4, top: 0.1, cliff: 160, way: 335, pts: [[19.5, 15.42], [19.72, 15.5]] },
  { id: 'varaha', en: 'Varaha', hi: 'वराह', look: 'rock', kind: 'rock', face: 'rock', h: 120, r: 0.38, top: 0.05, cliff: 205, way: 30, pts: [[20.36, 15.34], [20.58, 15.26], [20.78, 15.14]] },
  { id: 'vrishabha', en: 'Vrishabha', hi: 'वृषभ', look: 'rock', kind: 'rock', face: 'rock', h: 105, r: 0.36, top: 0.05, cliff: 265, way: 5, pts: [[21.2, 14.66], [21.27, 14.42], [21.24, 14.16]] },
  { id: 'rishigiri', en: 'Rishigiri', hi: 'ऋषिगिरि', look: 'rock', kind: 'rock', face: 'rock', h: 92, r: 0.34, top: 0.05, cliff: 25, way: 120, pts: [[19.5, 12.74], [19.7, 12.6], [19.92, 12.5]] },
  { id: 'gandhara_view', en: 'Gandhara Height', hi: 'गांधार शिखर', look: 'rock', kind: 'rock', face: 'grey', h: 92, r: 0.38, top: 0.06, cliff: 110, way: 300, pts: [[18.4, 3.62], [18.5, 3.5], [18.52, 3.32]] },
  { id: 'hathial', en: 'Takshashila Ridge', hi: 'तक्षशिला मेड़', look: 'rock', kind: 'rock', face: 'grey', h: 70, r: 0.27, top: 0.06, cliff: 20, way: 270, pts: [[18.76, 1.26], [19.02, 1.14], [19.3, 1.12], [19.56, 0.98]] },
  { id: 'raiders_w', en: "Raiders' Pass, west", hi: 'लुटेरा दर्रा, पश्चिम', look: 'rock', kind: 'rock', face: 'rock', h: 66, r: 0.24, top: 0.06, cliff: 90, way: 340, pts: [[0.5, 6.28], [0.58, 6.5], [0.55, 6.74], [0.6, 7.0]] },
  { id: 'raiders_e', en: "Raiders' Pass, east", hi: 'लुटेरा दर्रा, पूर्व', look: 'rock', kind: 'rock', face: 'rock', h: 72, r: 0.24, top: 0.06, cliff: 270, way: 20, pts: [[1.12, 6.32], [1.05, 6.55], [1.1, 6.78], [1.06, 7.0]] },
  { id: 'ridge_top_m', en: 'Matsya Peak', hi: 'मत्स्य शिखर', look: 'rock', kind: 'rock', face: 'rock', h: 84, r: 0.36, top: 0.05, cliff: 70, way: 230, pts: [[2.08, 5.92], [2.2, 6.0], [2.26, 6.16]] },
  { id: 'virata_rocks_n', en: "Virata's Rocks", hi: 'विराट की चट्टानें', look: 'boulders', kind: 'tor', face: 'granite', h: 50, r: 0.24, top: 0.1, cliff: 150, way: 320, pts: [[1.02, 2.82], [1.16, 2.74]] },
  { id: 'virata_rocks_e', en: "Bhima's Rocks", hi: 'भीम की चट्टानें', look: 'boulders', kind: 'tor', face: 'granite', h: 42, r: 0.22, top: 0.1, cliff: 330, way: 120, pts: [[2.9, 1.72], [3.0, 1.8]] },
  { id: 'ramganga_hills', en: 'Ramganga Hills', hi: 'रामगंगा पहाड़ियाँ', look: 'wood', kind: 'round', face: 'rock', h: 58, r: 0.33, top: 0.06, cliff: 250, way: 40, pts: [[15.32, 15.52], [15.46, 15.68]] },
  { id: 'drupada_mound', en: "Drupada's Mound", hi: 'द्रुपद टीला', look: 'grass', kind: 'mesa', face: 'brick', h: 16, r: 0.17, top: 0.4, cliff: 30, way: 230, pts: [[12.04, 3.62]] },
  { id: 'baka_hill', en: "Baka's Hill", hi: 'बक की पहाड़ी', look: 'wood', kind: 'round', face: 'clay', h: 26, r: 0.25, top: 0.12, cliff: 10, way: 190, pts: [[9.74, 4.36], [9.88, 4.42]] },
  { id: 'robber_mesa', en: "Robbers' Table", hi: 'लुटेरों की मेज़', look: 'bare', kind: 'mesa', face: 'clay', h: 26, r: 0.17, top: 0.4, cliff: 300, way: 100, pts: [[13.2, 0.9]] },
  { id: 'doab_scarp', en: 'The High Bank', hi: 'ऊँचा किनारा', look: 'bare', kind: 'bank', face: 'clay', h: 15, r: 0.07, back: 0.42, top: 0.05, cliff: 270, way: 90, pts: [[8.05, 4.2], [7.97, 4.75], [8.06, 5.1], [7.95, 5.6], [8.0, 5.95], [8.12, 6.3]] },
  { id: 'kuru_tila', en: 'Kuru Mound', hi: 'कुरु टीला', look: 'grass', kind: 'round', face: 'clay', h: 16, r: 0.16, top: 0.22, cliff: 330, way: 150, pts: [[9.06, 7.28], [9.13, 7.34]] },
  { id: 'kamyaka_rock', en: 'Kamyaka Rock', hi: 'काम्यक चट्टान', look: 'rock', kind: 'tor', face: 'granite', h: 38, r: 0.19, top: 0.1, cliff: 200, way: 60, pts: [[0.44, 10.46], [0.62, 10.54]] },
  { id: 'mathura_tila', en: 'Mathura Mound', hi: 'मथुरा टीला', look: 'grass', kind: 'mesa', face: 'brick', h: 13, r: 0.15, top: 0.35, cliff: 60, way: 260, pts: [[6.35, 1.95]] },
  { id: 'ridge_ip_north', en: 'The Ridge', hi: 'पहाड़ी मेड़', look: 'rock', kind: 'rock', face: 'rock', h: 42, r: 0.2, top: 0.08, cliff: 95, way: 200, pts: [[4.44, 6.16], [4.53, 6.5], [4.49, 6.9], [4.6, 7.25], [4.6, 7.68]] },
  { id: 'ridge_ip_south', en: 'South Ridge', hi: 'दक्षिणी मेड़', look: 'rock', kind: 'rock', face: 'rock', h: 32, r: 0.17, top: 0.08, cliff: 95, way: 190, pts: [[4.75, 4.5], [4.8, 4.8], [4.75, 5.12]] },
  { id: 'hidimba_bluff_n', en: 'Hidimba Bluff', hi: 'हिडिम्ब की कगार', look: 'wood', kind: 'bank', face: 'clay', h: 34, r: 0.12, back: 0.42, top: 0.08, cliff: 275, way: 90, pts: [[10.66, 9.36], [10.6, 9.62], [10.7, 9.86], [10.64, 10.08]] },
  { id: 'hidimba_bluff_s', en: 'Far Bank Hill', hi: 'उस पार की पहाड़ी', look: 'wood', kind: 'bank', face: 'clay', h: 38, r: 0.13, back: 0.46, top: 0.08, cliff: 262, way: 90, pts: [[10.92, 7.9], [10.82, 8.16], [10.86, 8.42], [10.76, 8.7]] },
];
// what a hill's cover is: forest and rock (0..1), its earth (sRGB); and what shows where it is steep
const COVER = { wood: [0.93, 0.3, [84, 84, 54]], rock: [0.2, 0.9, [138, 116, 86]], boulders: [0.14, 0.9, [150, 126, 94]], grass: [0.16, 0.35, [122, 116, 72]], burnt: [0.12, 0.6, [74, 66, 52]], bare: [0.06, 0.4, [156, 126, 88]], sand: [0, 0, [182, 154, 110]] };
const FACE = { rock: [122, 100, 80], grey: [122, 116, 108], granite: [146, 122, 98], clay: [168, 138, 98], brick: [148, 100, 72], sand: [190, 162, 116] };
const S2L = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
for (const v of Object.values(COVER)) v[2] = v[2].map(S2L); for (const k of Object.keys(FACE)) FACE[k] = FACE[k].map(S2L);
const DIR = (deg) => [Math.sin(deg * Math.PI / 180), Math.cos(deg * Math.PI / 180)], s01 = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

// planForms(spec, regions, locs): once, at the end of makeSpec (spec.js), for what the plan itself must know (the map's signs and names: ui/mapland.js)
export function planForms(spec) { spec.forms = FORMS; }

// ---------------------------------------------------------------- one hill by itself: its height over the land (m) at x, y (km)
// out.u: how far down it is (0 the crest, 1 the foot)
function shape(f, x, y, out) {
  const r = f.r, q = 1 / r, k = f.k;
  // its foot and its crest wind
  const X = x + (vnoise(x * q * 1.2 + k, y * q * 1.2, 101) - 0.5) * 0.55 * r + (vnoise(x * q * 3.7, y * q * 3.7 + k, 102) - 0.5) * 0.2 * r, Y = y + (vnoise(x * q * 1.2, y * q * 1.2 - k, 103) - 0.5) * 0.55 * r + (vnoise(x * q * 3.7 - k, y * q * 3.7, 104) - 0.5) * 0.2 * r;
  let d = 1e9, nx = 0, ny = 1, al = 0; const P = f.pts;
  if (P.length === 1) { nx = X - P[0][0]; ny = Y - P[0][1]; d = Math.hypot(nx, ny); }
  else for (let i = 1, s = 0; i < P.length; i++) {
    const a = P[i - 1], b = P[i], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); let t = ((X - a[0]) * dx + (Y - a[1]) * dy) / (L * L); t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = X - a[0] - dx * t, ey = Y - a[1] - dy * t, e = Math.hypot(ex, ey); if (e < d) { d = e; nx = ex; ny = ey; al = s + L * t; } s += L;
  }
  if (d > 1e-6) { nx /= d; ny /= d; }
  // the steep side is narrow, the way up is long
  const c = nx * f.C[0] + ny * f.C[1], cw = nx * f.W[0] + ny * f.W[1], steep = s01((c + 0.35) / 0.9), back = f.back || r * (f.kind === 'round' ? 1.15 : 1.3), front = f.kind === 'bank' ? r : r * (f.kind === 'round' ? 0.8 : f.kind === 'tor' ? 0.85 : 0.72);
  let w = lerp(back, front, steep) * (0.78 + 0.44 * vnoise(al * q * 1.5 + nx * 1.4 + k, ny * 1.4 + 5, 105)); const ramp = s01((cw - 0.72) / 0.25); w *= 1 + ramp * (f.kind === 'bank' ? 0 : 0.75);
  const u = d / w; out.u = u; if (u >= 1) return 0;
  const v = f.top ? Math.max(0, (u - f.top) / (1 - f.top)) : u;
  // the crest: summits and saddles
  const cr = f.kind === 'rock' ? 0.58 : f.kind === 'bank' ? 0.8 : 0.72, n0 = vnoise(al * q * (f.kind === 'rock' ? 1.7 : 2.1) + k * 3, 7.7, 106), n1 = vnoise(al * q * 6.1 + k, 3.3, 113);
  let top = f.h * (P.length > 1 ? cr + (1.04 - cr) * (n0 * 0.78 + n1 * 0.22) * 1.12 : 1), p;
  if (f.kind === 'round') p = 1 - s01(v * lerp(1, 1.12, steep));
  else if (f.kind === 'mesa') p = 1 - 0.8 * s01(v / lerp(0.62, 0.36, steep)) - 0.2 * s01(v);
  else if (f.kind === 'dune') p = lerp(Math.pow(1 - v, 1.35), 1 - s01(v * 0.9 + 0.1 * v), steep);
  else if (f.kind === 'tor') p = 0.62 * (1 - s01(v)) + 0.38 * (1 - s01(v * 1.7));
  else {
    // a cliff under the crest, below it the rubble; behind, a long slope
    const cl = v < 0.3 ? 1 - 0.56 * s01(v / 0.3) : 0.44 * Math.pow(1 - (v - 0.3) / 0.7, 1.4), lee = f.kind === 'bank' ? 1 - s01(v) : Math.pow(1 - v, 1.25) * 0.75 + 0.25 * (1 - s01(v));
    p = lerp(lee, f.kind === 'bank' ? 1 - 0.86 * s01(v / 0.62) - 0.14 * s01(v) : cl, steep);
  }
  // gullies run down it, spurs stand between them (none in the way up)
  const mid = Math.min(1, v * 3.2) * Math.min(1, (1 - v) * 2.6), g = 1 - Math.abs(2 * vnoise(al * q * 3.1 + nx * 2.3 - k, ny * 2.3 + v * 0.9, 107) - 1), g2 = 1 - Math.abs(2 * vnoise(al * q * 7.3 + nx * 5.1 + k, ny * 5.1 + v * 1.5, 108) - 1);
  const cut = f.kind === 'dune' ? 0.08 : f.kind === 'mesa' || f.kind === 'bank' ? 0.42 : f.kind === 'rock' ? 0.36 : f.kind === 'tor' ? 0.3 : 0.3;
  let h = top * p * (1 - (cut * g * g + cut * 0.45 * g2 * g2) * mid * (1 - 0.8 * ramp));
  // knobs of bare rock on the domes; broken ledges on the rock hills
  if (f.kind === 'tor') { const n = vnoise(x * 11 + k, y * 11, 109), m = vnoise(x * 23, y * 23 + k, 110); h += f.h * (0.34 * Math.pow(Math.max(0, n - 0.42) / 0.58, 1.5) + 0.1 * m) * s01((1 - v) * 1.8) * (1 - 0.7 * ramp); }
  else if (f.kind === 'rock') {
    h += f.h * 0.1 * (vnoise(x * q * 5 + k, y * q * 5, 111) - 0.5) * s01((1 - v) * 3) * 2 * (1 - 0.6 * ramp);
    const st = 7 + f.h * 0.05, z = h / st + 0.6 * vnoise(x * 3, y * 3, 112), fl = Math.floor(z), ledge = (fl + s01((z - fl - 0.35) / 0.55)) * st - 0.6 * st * vnoise(x * 3, y * 3, 112); h = lerp(h, Math.max(0, ledge), 0.5 * (1 - ramp) * s01(h / st));
  }
  return Math.max(0, h);
}

// ---------------------------------------------------------------- all of them on the land
const NET = 64, PART = 16, Q = NET / PART, NP = PART + 1, KEPT = 64;          // squares a km; a piece: 16 x 16 squares (250 m); pieces a km; pieces kept
const segD = (x, y, s) => { const dx = s[2] - s[0], dy = s[3] - s[1], L = dx * dx + dy * dy; let t = L > 0 ? ((x - s[0]) * dx + (y - s[1]) * dy) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(s[0] + dx * t - x, s[1] + dy * t - y); };
const BUILT = [[7, 8], [7, 9], [8, 8], [8, 9], [8, 10], [9, 8], [9, 9], [9, 10]];          // (the towns' built tiles: no hill within 130 m of them, height.js BLEND)

export class Forms {
  constructor(spec) {
    const WALLED = /^(capital|city|town|hill_fort|fort)$/; this.list = FORMS.map((f, i) => ({ ...f, k: 3.7 + i * 5.31, C: DIR(f.cliff), W: DIR(f.way), i }));
    const D = spec.domain; this.x0 = D.x0; this.y0 = D.y0; this.nx = (D.x1 - D.x0) * Q; this.ny = (D.y1 - D.y0) * Q; this.at = new Uint8Array(this.nx * this.ny); this.sets = [null]; const keys = new Map([['', 0]]);
    for (const f of this.list) {
      const m = Math.max(f.back || 0, f.r * 1.3 * 1.22 * 1.75) + f.r * 0.4, xs = f.pts.map((p) => p[0]), ys = f.pts.map((p) => p[1]), b = (f.box = [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m]);
      const near = (x, y, r) => x > b[0] - r && y > b[1] - r && x < b[2] + r && y < b[3] + r;
      // what was there before and stays as it is: [ax, ay, bx, by, how far it is kept, over how much the hill comes up]
      f.free = []; const W = (h) => 0.045 + h * 0.0019;
      for (const r of spec.roads) for (let i = 1; i < r.pts.length; i++) { const p = r.pts[i - 1], q = r.pts[i]; if (near(p[0], p[1], 0.3) || near(q[0], q[1], 0.3)) f.free.push([p[0], p[1], q[0], q[1], 0.012, W(f.h)]); }
      for (const s of spec.settlements) { const R = s.size * 0.5 * (WALLED.test(s.kind) ? 1.12 : 1.25) + (s.kind === 'capital' ? 0.08 : 0.04), R2 = WALLED.test(s.kind) ? Math.max(R * 1.3, s.size * 0.5 + 0.1) : R * 1.3; if (near(s.x, s.y, R2 + 0.1)) f.free.push([s.x, s.y, s.x, s.y, R2, W(f.h) * 0.8]); }
      f.tiles = BUILT.filter(([x, y]) => near(x + 0.5, y + 0.5, 0.7));
      // the places of missions on it
      f.shelf = []; for (const p of spec.spots || []) if (near(p[0], p[1], 0.05)) { const R = Math.min(60, Math.max(13, p[4] || 0, p[8] || 0)) / 1000; f.shelf.push({ x: p[0], y: p[1], R, id: p[3] || null, h: 0 }); }
      for (let j = Math.max(0, Math.floor((b[1] - D.y0) * Q)); j <= Math.min(this.ny - 1, Math.floor((b[3] - D.y0) * Q)); j++) for (let i = Math.max(0, Math.floor((b[0] - D.x0) * Q)); i <= Math.min(this.nx - 1, Math.floor((b[2] - D.x0) * Q)); i++) {
        const c = j * this.nx + i, l = [...(this.sets[this.at[c]] || []), f], key = l.map((q) => q.i).join(); let n = keys.get(key); if (n === undefined) { keys.set(key, (n = this.sets.length)); this.sets.push(l); } this.at[c] = n;
      }
    }
    // a terrace for each of them: level, at the hill's own height there; those that lie together lie on one
    this.o = {}; for (const f of this.list) {
      const L = f.shelf; for (const s of L) { let n = 0; for (let k = 0; k < 9; k++) { const a = k * 0.785, d = k ? s.R * 0.8 : 0; n += this.one(f, s.x + Math.cos(a) * d, s.y + Math.sin(a) * d, false); } s.h = n / 9; }
      f.shelf = L.filter((s) => s.h > 0.3); const done = new Set(); for (const s of f.shelf) { if (done.has(s)) continue; const G = [s]; done.add(s); for (let i = 0; i < G.length; i++) for (const t of f.shelf) if (!done.has(t) && Math.hypot(t.x - G[i].x, t.y - G[i].y) < t.R + G[i].R + 0.012) { G.push(t); done.add(t); } const h = G.reduce((n, t) => n + t.h, 0) / G.length; for (const t of G) t.h = h; }
    }
    this.parts = new Map(); this.asked = new Map(); this.last = null; this.lastC = -1;
  }
  // how much of the hill may stand here: 0 on a road, in a village
  keep(f, x, y) {
    let k = 1; for (const s of f.free) { const d = segD(x, y, s); if (d < s[4]) return 0; if (d < s[4] + s[5]) k = Math.min(k, s01((d - s[4]) / s[5])); }
    for (const [a, b] of f.tiles) { const d = Math.hypot(Math.max(0, a - x, x - a - 1), Math.max(0, b - y, y - b - 1)); k = Math.min(k, s01((d - 0.135) / 0.12)); } return k;
  }
  // one hill at a point: its height with all that gives way (o.u, o.k: how far down, how much of it stands)
  one(f, x, y, level = true) {
    const b = f.box, o = this.o; o.u = 1; if (x < b[0] || y < b[1] || x > b[2] || y > b[3]) return 0; let h = shape(f, x, y, o); if (h <= 0) return 0; h *= this.keep(f, x, y);
    if (level && f.shelf.length) { let w = 0, sw = 0, sh = 0; for (const s of f.shelf) { const d = Math.hypot(x - s.x, y - s.y); if (d > s.R + 0.034) continue; const v = 1 - s01((d - s.R) / 0.034); w = Math.max(w, v); sw += v * v; sh += s.h * v * v; } if (sw > 0) { h = lerp(h, sh / sw, w); o.flat = w; } }
    return h;
  }
  // the hills at a corner of the net: v[0] height, v[1] how much hill is there (0..1), v[2] which
  corner(set, i, j, v) { const x = i / NET, y = j / NET; v[0] = 0; v[1] = 0; v[2] = 0; for (const f of set) { const h = this.one(f, x, y); if (h > v[0]) { v[0] = h; v[2] = f.i; } } v[1] = s01(v[0] / 5); return v; }
  // a piece of 250 m, worked out once: h (m), cover (0..255), steep (0..255), which hill
  piece(c, set) {
    const I = (c % this.nx + this.x0 * Q) * PART, J = (Math.floor(c / this.nx) + this.y0 * Q) * PART, G = NP + 2, H = new Float32Array(G * G), v = [0, 0, 0], p = { h: new Float32Array(NP * NP), w: new Uint8Array(NP * NP), s: new Uint8Array(NP * NP), f: new Uint8Array(NP * NP) };
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const n = (j - 1) * NP + i - 1, inn = i && j && i <= NP && j <= NP; this.corner(set, I + i - 1, J + j - 1, v); H[j * G + i] = v[0]; if (inn) { p.h[n] = v[0]; p.w[n] = v[1] * 255; p.f[n] = v[2]; } }
    const m = 2000 / NET; for (let j = 0; j < NP; j++) for (let i = 0; i < NP; i++) { const q = (j + 1) * G + i + 1; p.s[j * NP + i] = Math.min(255, Math.hypot(H[q + 1] - H[q - 1], H[q + G] - H[q - G]) / m * 200); }
    this.parts.set(c, p); if (this.parts.size > KEPT) this.parts.delete(this.parts.keys().next().value); return p;
  }
  // x, y km; h m; o: the biome's numbers there
  raise(x, y, h, o) {
    o.hill = o.bare = 0; o.face = null;
    const fx = x * NET, fy = y * NET, i = Math.floor(fx), j = Math.floor(fy), gx = Math.floor(i / PART) - this.x0 * Q, gy = Math.floor(j / PART) - this.y0 * Q; if (gx < 0 || gy < 0 || gx >= this.nx || gy >= this.ny) return h; const c = gy * this.nx + gx, n = this.at[c]; if (!n) return h;
    let p = c === this.lastC ? this.last : this.parts.get(c); if (!p) { const a = (this.asked.get(c) || 0) + 1; if (a > 6) { this.asked.delete(c); p = this.piece(c, this.sets[n]); } else this.asked.set(c, a); }
    const u = fx - i, v = fy - j; let up, w, s, f;
    if (p) {
      this.lastC = c; this.last = p; const a = (j - (gy + this.y0 * Q) * PART) * NP + i - (gx + this.x0 * Q) * PART, b = a + NP, t = (A) => (u >= v ? A[a] + (A[a + 1] - A[a]) * u + (A[b + 1] - A[a + 1]) * v : A[a] + (A[b + 1] - A[b]) * u + (A[b] - A[a]) * v);          // (cut into triangles as the drawn squares are, build.js gridHeight)
      up = t(p.h); if (up <= 0.02) return h; w = t(p.w) / 255; s = t(p.s) / 200; f = this.list[p.f[u + v > 1 ? b + 1 : a] || p.f[a + 1]];
    } else {
      // (a place asked for only now and then: the four corners, so that it is the same height as from the piece)
      const set = this.sets[n], A = this.corner(set, i, j, [0, 0, 0]), B = this.corner(set, i + 1, j, [0, 0, 0]), E = this.corner(set, i, j + 1, [0, 0, 0]), F = this.corner(set, i + 1, j + 1, [0, 0, 0]), t = (k) => (u >= v ? A[k] + (B[k] - A[k]) * u + (F[k] - B[k]) * v : A[k] + (F[k] - E[k]) * u + (E[k] - A[k]) * v);
      up = t(0); if (up <= 0.02) return h; w = t(1); s = Math.hypot(u >= v ? B[0] - A[0] : F[0] - E[0], u >= v ? F[0] - B[0] : E[0] - A[0]) * NET / 1000; f = this.list[(u + v > 1 ? F : A)[2] || B[2]];
    }
    // what grows on it and what shows where it is steep
    const L = COVER[f.look], R = FACE[f.face], bare = w * s01((s - (f.look === 'wood' ? 0.5 : 0.3)) / 0.3), cw = w * (1 - bare);
    o.forest = lerp(o.forest, L[0] * (1 - 0.75 * bare), w); o.farm *= 1 - w; o.pool *= 1 - w; o.rock = lerp(o.rock, L[1], w); o.hill = w; o.bare = bare; o.face = f.face;
    o.r += (L[2][0] - o.r) * cw * 0.85; o.g += (L[2][1] - o.g) * cw * 0.85; o.b += (L[2][2] - o.b) * cw * 0.85; o.r += (R[0] - o.r) * bare; o.g += (R[1] - o.g) * bare; o.b += (R[2] - o.b) * bare;
    // (the waves the land had there go into the hill: the two together were walls of 2 m a metre)
    const wave = h - 6; return h + up - (wave > 0 ? wave * w * 0.75 * Math.min(1, up / (wave + 1)) : 0);
  }
}
// makeForms(spec) -> { raise(x, y, h, o) -> h }: asked in LandFn.macro (height.js) right after the mountains, before places, roads and rivers level the ground
export function makeForms(spec) { return spec.noForms ? null : new Forms(spec); }          // (noForms: test_landforms.mjs)
