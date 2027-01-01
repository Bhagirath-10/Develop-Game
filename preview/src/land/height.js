// The height and the look of the land at any point (src/land): one function of the plan (spec.js), the same in the
// page (the hero's feet, the mission's people, the map) and in the land worker (the chunk meshes).  x east, y north in
// km; heights in metres over the same zero as the built tiles (their plain lies at 3.5-5 m, the rivers' surface at
// 0.65 m, the Ganga's bed at -3.2 m).
//
// The height is made of: the plain (3.6 m and a gentle swell), the hills of each biome (blended between the 1 km
// squares), the Himavat in the north, dunes in the desert, the ravines' gullies, then levelled where people live
// (towns, villages, camps, the named places), levelled across the roads, cut by the rivers (a bed, a sandy bank, a
// valley that widens in the hills; shallow at the fords), a moat round the walled towns, and at last blended into
// the built tiles' own edges (their ground as built, sampled when a tile loads), so the two meet without a step.
import { vnoise, fbm, ridged, smooth, lerp, clamp, hash2 } from './noise.js';
import { DOMAIN, WATER_Y, ROAD_HALF, LAKES } from './spec.js';
import { makeForms } from './forms.js';
import { makeSea } from './sea.js';
import { makeLooks, GRASS } from './region_look.js';

// per biome: hills (m), how ridged, their size (1/km), trees (0..1), fields (0..1), dunes, gullies, mountains, colour (sRGB)
const B = {
  riverine_farmland: { amp: 1.4, ridge: 0, sc: 1.4, forest: 0.03, farm: 0.8, col: [104, 101, 70] },
  city: { amp: 1.0, ridge: 0, sc: 1.4, forest: 0.02, farm: 0.5, col: [112, 104, 76] },
  dry_deciduous_forest: { amp: 6, ridge: 0.25, sc: 1.1, forest: 0.8, farm: 0.04, col: [96, 92, 62] },
  sal_forest: { amp: 4, ridge: 0.1, sc: 1.2, forest: 0.92, farm: 0.0, col: [82, 88, 56] },
  dry_grassland: { amp: 3, ridge: 0.1, sc: 1.0, forest: 0.09, farm: 0.18, pool: 0.4, col: [130, 120, 80] },
  siwalik_foothills: { amp: 150, ridge: 0.85, sc: 0.9, forest: 0.62, farm: 0.03, col: [94, 92, 64], rock: 0.4 },
  terai_grassland: { amp: 1.2, ridge: 0, sc: 1.3, forest: 0.3, farm: 0.08, col: [100, 108, 66] },
  ravines: { amp: 4, ridge: 0.3, sc: 1.6, forest: 0.08, farm: 0.08, gully: 1, col: [146, 118, 84] },
  aravalli_scrub: { amp: 60, ridge: 0.9, sc: 1.05, forest: 0.16, farm: 0.12, col: [140, 122, 92], rock: 0.6 },
  battlefield_plain: { amp: 0.8, ridge: 0, sc: 1.0, forest: 0.05, farm: 0.04, pool: 1, col: [128, 122, 80] },
  thar_margin: { amp: 3, ridge: 0, sc: 1.0, forest: 0.03, farm: 0.02, dune: 1, col: [160, 138, 100] },
  thar_desert: { amp: 4, ridge: 0, sc: 0.8, forest: 0.0, farm: 0.0, dune: 1.8, col: [176, 150, 108] },
  himalaya: { amp: 200, ridge: 0.9, sc: 0.6, forest: 0.5, farm: 0.0, mtn: 1, col: [88, 88, 68], rock: 0.8 },
  vindhya: { amp: 120, ridge: 0.8, sc: 0.55, forest: 0.4, farm: 0.05, col: [118, 104, 76], rock: 0.5 },
};
// each biome as a row of numbers (fast to blend): amp ridge sc forest farm dune gully mtn rock r g b (linear)
const KEYS = ['amp', 'ridge', 'sc', 'forest', 'farm', 'dune', 'gully', 'mtn', 'rock', 'pool'];
const S2L = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
for (const b of Object.values(B)) { b.v = new Float64Array(13); KEYS.forEach((k, i) => { b.v[i] = b[k] || 0; }); b.col.forEach((c, i) => { b.v[10 + i] = S2L(c); }); }
const _m = new Float64Array(13);
const WALLED = new Set(['capital', 'city', 'town', 'hill_fort', 'fort']);
const CELL = 1;                         // km: the cells of the features' index
const BLEND = 0.13;                     // km: the land meets a built tile's edge over this

export class LandFn {
  constructor(spec) {
    this.s = spec; const D = DOMAIN; this.bcache = new Map();
    this.forms = makeForms(spec); this.sea = makeSea(spec); this.looks = makeLooks(spec);          // (null while their files are empty)
    this.nx = D.x1 - D.x0; this.ny = D.y1 - D.y0;
    this.cells = new Array(this.nx * this.ny);
    for (let i = 0; i < this.cells.length; i++) this.cells[i] = { riv: [], road: [], sett: [], ford: [], spot: [], spit: [] };
    this.tiles = [];                     // loaded built tiles: { id, x, y, edges: { S, N, W, E: Float32Array(n) }, col }
    // river legs: [ax, ay, bx, by, half width a, half width b (km), valley reach (km)]
    for (const r of [...spec.rivers, ...LAKES]) for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], b = r.pts[i + 1];
      const leg = { ax: a[0], ay: a[1], bx: b[0], by: b[1], wa: Math.max(0.014, a[2] / 2000), wb: Math.max(0.014, b[2] / 2000), river: r };
      // how far the valley reaches: as far as the land beside it stands above the valley's sides
      let hm = 4; const o = {};
      for (const [fx, fy] of [[0, 0], [0.5, 0], [1, 0], [0.5, 0.7], [0.5, -0.7], [0.5, 1.4], [0.5, -1.4]]) {
        const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
        this.macro(a[0] + dx * fx - (dy / l) * fy, a[1] + dy * fx + (dx / l) * fy, o); hm = Math.max(hm, o.h + 2);
      }
      const reach = Math.max(leg.wa, leg.wb) + (260 * Math.sqrt(hm / 30) + 80) / 1000;
      this.index(leg, 'riv', reach);
    }
    for (const r of spec.roads) {
      const hw = (ROAD_HALF[r.cls] || 1.5) / 1000;
      for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1]; this.index({ ax: a[0], ay: a[1], bx: b[0], by: b[1], hw, road: r }, 'road', hw + 0.03); }
    }
    for (const s of spec.settlements) {
      s.R = s.size * 0.5 * (WALLED.has(s.kind) ? 1.12 : 1.25) + (s.kind === 'capital' ? 0.08 : 0.04);
      s.walled = WALLED.has(s.kind);
      s.wallS = s.walled ? s.size * 0.5 * 0.86 : 0;
      this.index({ ax: s.x, ay: s.y, bx: s.x, by: s.y, s }, 'sett', s.R * 1.4 + 0.65);
    }
    for (const p of spec.pois) this.index({ ax: p.x, ay: p.y, bx: p.x, by: p.y, p }, 'sett', 0.08);
    for (const f of spec.fords) this.index({ ax: f.x, ay: f.y, bx: f.x, by: f.y, f }, 'ford', f.r + 0.02);
    // the places missions use: never under water (a landing of earth where one lies in a river, doc 20 #9)
    for (const p of spec.spots || []) if (!p[6]) this.index({ ax: p[0], ay: p[1], bx: p[0], by: p[1], green: !!p[5], trod: p[7] || 0 }, 'spot', 0.02);
    // the levelled height of each place: the land's own height at its middle (no river, no level), not under the plain
    const o = {};
    for (const s of spec.settlements) { this.macro(s.x, s.y, o); s.h = Math.max(3.5, o.h - o.small); }
    this.o = {};
    // a place in the water (its landing an island) gets a spit of earth to the nearest bank that goes on into the land,
    // so it is reached on foot (test_places.mjs walks there); none longer than 300 m
    this.spits = [];
    for (const p of spec.spots || []) {
      if (!p[3] || p[6] || this.height(p[0], p[1]) > WATER_Y + 1.5) continue;
      let wet = 0; for (let k = 0; k < 8; k++) if (this.height(p[0] + Math.cos(k * 0.785) * 0.03, p[1] + Math.sin(k * 0.785) * 0.03) < WATER_Y - 0.45) wet++;
      if (wet < 3) continue;
      let best = null;
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2, ux = Math.cos(a), uy = Math.sin(a);
        for (let d = 0.02; d < 0.3 && (!best || d < best.d); d += 0.008) {
          const x = p[0] + ux * d, y = p[1] + uy * d;
          if (this.height(x, y) < WATER_Y + 0.3) continue;
          // (land that goes on: 30 and 60 m further too)
          if (this.height(x + ux * 0.03, y + uy * 0.03) < WATER_Y + 0.2 || this.height(x + ux * 0.06, y + uy * 0.06) < WATER_Y + 0.2) break;
          best = { d, x: x + ux * 0.008, y: y + uy * 0.008 }; break;
        }
      }
      if (!best) continue;
      const it = { ax: p[0], ay: p[1], bx: best.x, by: best.y, id: p[3] }; this.spits.push(it); this.index(it, 'spit', 0.012);
    }
  }
  index(item, list, reach) {
    const D = DOMAIN;
    const x0 = Math.floor(Math.min(item.ax, item.bx) - reach - D.x0), x1 = Math.floor(Math.max(item.ax, item.bx) + reach - D.x0);
    const y0 = Math.floor(Math.min(item.ay, item.by) - reach - D.y0), y1 = Math.floor(Math.max(item.ay, item.by) + reach - D.y0);
    for (let j = Math.max(0, y0); j <= Math.min(this.ny - 1, y1); j++) for (let i = Math.max(0, x0); i <= Math.min(this.nx - 1, x1); i++) this.cells[j * this.nx + i][list].push(item);
  }
  cell(x, y) {
    const i = Math.floor(x - DOMAIN.x0), j = Math.floor(y - DOMAIN.y0);
    return i < 0 || j < 0 || i >= this.nx || j >= this.ny ? null : this.cells[j * this.nx + i];
  }
  biome(ix, iy) {
    const k = ix * 4096 + iy; let b = this.bcache.get(k);
    if (!b) { b = B[this.s.biomeAt(ix, iy)] || B.riverine_farmland; this.bcache.set(k, b); }
    return b;
  }

  // the land before people and rivers: o.h (m), o.small (the fine swell, left out where things are levelled), the
  // biome's numbers blended (o.forest, o.farm, o.rock, o.mtn) and its colour (o.r, o.g, o.b linear)
  macro(x, y, o) {
    // the biome squares blended over their middles, the borders bent by a slow noise
    const wx = x - 0.5 + (vnoise(x * 0.9, y * 0.9, 3) - 0.5) * 0.8, wy = y - 0.5 + (vnoise(x * 0.9 + 7, y * 0.9 - 3, 4) - 0.5) * 0.8;
    const ix = Math.floor(wx), iy = Math.floor(wy); let fu = wx - ix, fv = wy - iy;
    fu = fu * fu * (3 - 2 * fu); fv = fv * fv * (3 - 2 * fv);
    const b00 = this.biome(ix, iy), b10 = this.biome(ix + 1, iy), b01 = this.biome(ix, iy + 1), b11 = this.biome(ix + 1, iy + 1);
    const w00 = (1 - fu) * (1 - fv), w10 = fu * (1 - fv), w01 = (1 - fu) * fv, w11 = fu * fv;
    const v00 = b00.v, v10 = b10.v, v01 = b01.v, v11 = b11.v;
    for (let k = 0; k < 13; k++) _m[k] = v00[k] * w00 + v10[k] * w10 + v01[k] * w01 + v11[k] * w11;
    o.amp = _m[0]; o.ridge = _m[1]; o.sc = _m[2]; o.forest = _m[3]; o.farm = _m[4]; o.dune = _m[5]; o.gully = _m[6]; o.mtn = _m[7]; o.rock = _m[8]; o.pool = _m[9];
    o.r = _m[10]; o.g = _m[11]; o.b = _m[12];
    // the plain: 3.6 m and a swell of a metre over a kilometre or two
    let h = 3.7 + (fbm(x * 0.55, y * 0.55, 3, 11) - 0.5) * 2.0;
    const small = (vnoise(x * 7.0, y * 7.0, 12) - 0.5) * 0.6 + (vnoise(x * 19, y * 19, 13) - 0.5) * 0.25;
    // hills: soft swells mixed with ridges, flatter in the valleys
    if (o.amp > 1.5) {
      const sc = o.sc;
      const n = fbm(x * sc, y * sc, 4, 21) * (1 - o.ridge) + ridged(x * sc * 0.8, y * sc * 0.8, 4, 22) * o.ridge;
      h += o.amp * Math.pow(Math.max(0, n - 0.12) / 0.88, 1.6);
    } else h += o.amp * (fbm(x * 1.3, y * 1.3, 2, 23) - 0.5);
    // the Himavat: the snow mountains rise to the north (several km high far off, past the foothills)
    if (o.mtn > 0) {
      const yw = y + (vnoise(x * 0.17, 3.3, 33) - 0.5) * 6;          // the mountain front wanders
      const env = 500 + 4600 * smooth(21, 38, yw);
      const m = ridged(x * 0.16 + 3.1, y * 0.16, 5, 31) * 0.75 + fbm(x * 0.5, y * 0.5, 3, 32) * 0.25;
      h += o.mtn * env * Math.pow(m, 1.35) * smooth(18, 23.5, yw);
    }
    if (this.forms) h = this.forms.raise(x, y, h, o);          // the named hills, ridges and gorges (forms.js)
    // dunes: long ridges across the wind (from the south-west)
    if (o.dune > 0) h += o.dune * 6 * Math.pow(1 - Math.abs(vnoise(x * 2.2 + y * 0.9, y * 4.5 - x * 0.6, 41) * 2 - 1), 2);
    // gullies of the ravines: a maze of cuts several metres deep
    if (o.gully > 0) {
      const t = Math.abs(fbm(x * 3.4, y * 3.4, 3, 51) - 0.5);
      const cut = o.gully * 9 * Math.pow(Math.max(0, 1 - t / 0.07), 2) * (0.6 + 0.4 * vnoise(x * 6, y * 6, 52));
      h = Math.max(Math.min(h, 1.6), h - cut);
    }
    // pools and wet hollows of the open plains (the pools of Kurukshetra): a few metres below the water here and there
    if (o.pool > 0) { const q = vnoise(x * 3.1 + 11, y * 3.1 - 4, 81); if (q > 0.8) h -= o.pool * 7 * smooth(0.8, 0.93, q); }
    o.h = h + small; o.small = small;
    return o;
  }

  // the full sample: o.h and the look (o.r g b, o.forest, o.farm, o.road, o.town, o.wet, o.sand, o.rock, o.snowy)
  sample(x, y, o = this.o) {
    this.macro(x, y, o);
    let h = o.h; const flat = h - o.small;
    o.road = 0; o.town = 0; o.wet = 0; o.sand = 0; o.moat = 0; o.street = 0; o.tile = 0;
    let farmNear = 0, keep = 0;            // keep: a walled town here, no river cuts into it
    const c = this.cell(x, y);
    if (c) {
      // places: levelled round their middle; fields round villages and towns
      for (const it of c.sett) {
        const dx = x - it.ax, dy = y - it.ay, d = Math.sqrt(dx * dx + dy * dy);
        if (it.p) { const w = 1 - smooth(0.03, 0.07, d); if (w > 0) h = lerp(h, flat, w * 0.8); continue; }
        const s = it.s, R = s.R;
        // (a walled town is levelled as its square, a little past its moat; the rest round their middle)
        const dd = s.walled ? Math.max(Math.abs(dx), Math.abs(dy)) * 1.12 : d;
        const w = 1 - smooth(R * 0.8, R * 1.3, dd);
        if (s.walled) keep = Math.max(keep, 1 - smooth(s.wallS + 0.045, s.wallS + 0.09, Math.max(Math.abs(dx), Math.abs(dy))));
        if (w > 0) { h = lerp(h, s.h + o.small * 0.25, w); o.town = Math.max(o.town, w); }
        if (s.kind !== 'ashrama' && s.kind !== 'camp' && s.kind !== 'war_camp' && s.kind !== 'hill_fort' && s.kind !== 'contest' && s.kind !== 'grandstand') farmNear = Math.max(farmNear, 1 - smooth(R * 1.1 + 0.25, R * 1.1 + 0.65, d));
        if (s.walled && s.kind !== 'hill_fort') {
          // the moat outside the wall, with a causeway at each gate (the middle of each side)
          const ax = Math.abs(dx), ay = Math.abs(dy), cheb = Math.max(ax, ay), S = s.wallS;
          const m = smooth(S + 0.010, S + 0.016, cheb) * (1 - smooth(S + 0.030, S + 0.036, cheb));
          const gate = 1 - smooth(0.008, 0.012, Math.min(ax, ay));
          if (m > 0 && gate < 1) {
            // (no moat where a mission stands: a causeway of earth there)
            const mm = m * (1 - gate) * smooth(0.025, 0.05, this.spotDist(x, y)); h = lerp(h, WATER_Y - 1.5, mm); o.moat = Math.max(o.moat, mm);
          }
          o.street = Math.max(o.street, 1 - smooth(S - 0.004, S + 0.004, cheb));
        }
      }
      // roads: level across, packed earth
      for (const it of c.road) {
        const dx = it.bx - it.ax, dy = it.by - it.ay, L2 = dx * dx + dy * dy;
        let t = L2 > 0 ? ((x - it.ax) * dx + (y - it.ay) * dy) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = it.ax + dx * t - x, qy = it.ay + dy * t - y, d = Math.sqrt(qx * qx + qy * qy);
        if (d > it.hw + 0.03) continue;
        const w = 1 - smooth(it.hw + 0.003, it.hw + 0.02, d);
        h = lerp(h, flat, w);
        o.road = Math.max(o.road, 1 - smooth(it.hw * 0.7, it.hw * 1.25, d));
      }
      // rivers: the bed, a sandy bank, a valley that widens in the hills; shallow at the fords
      let prof = 1e9;
      // (the banks wind: the width wanders by a fifth over some 80 m and by a few metres over 20 m, so no bank is a
      // ruler's line; little bays, spits of sand)
      const wan = c.riv.length ? (vnoise(x * 14, y * 14, 77) - 0.5) * 0.7 : 0, wan2 = c.riv.length ? (vnoise(x * 50, y * 50, 78) - 0.5) * 16 : 0;
      for (const it of c.riv) {
        const dx = it.bx - it.ax, dy = it.by - it.ay, L2 = dx * dx + dy * dy;
        let t = L2 > 0 ? ((x - it.ax) * dx + (y - it.ay) * dy) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = it.ax + dx * t - x, qy = it.ay + dy * t - y, d = Math.sqrt(qx * qx + qy * qy) * 1000;     // m
        const w0 = (it.wa + (it.wb - it.wa) * t) * 1000, w = Math.max(6, w0 * (1 + wan) + wan2);
        const bed = WATER_Y - clamp(0.6 + w0 * 0.0205, 0.6, 3.9);
        let p;
        if (d < w) { const k = d / w; p = bed + (WATER_Y - 0.35 - bed) * k * k * k; }
        else { const e = d - w; p = WATER_Y - 0.35 + e * 0.045 + Math.pow(e / 260, 2) * 30; }
        if (p < prof) prof = p;
        const sandW = 14 + w * 0.12;
        o.sand = Math.max(o.sand, 1 - smooth(w, w + sandW, d));
        o.wet = Math.max(o.wet, 1 - smooth(w + sandW * 0.3, w + sandW * 2.2 + 40, d));
      }
      if (prof < 1e8) {
        for (const it of c.ford) {
          const d = Math.hypot(x - it.ax, y - it.ay), f = 1 - smooth(it.f.r * 0.55, it.f.r, d);
          if (f > 0 && prof < WATER_Y - 0.4) prof = lerp(prof, WATER_Y - 0.4, f);
        }
        if (keep > 0) prof = lerp(prof, Math.max(prof, h), keep);
        if (prof < h) h = prof;
        if (keep > 0) { o.sand *= 1 - keep; o.wet *= 1 - keep; }
        for (const it of c.spot) {
          const w = 1 - smooth(0.009, 0.017, Math.hypot(x - it.ax, y - it.ay));
          if (w > 0 && h < WATER_Y + 0.6) h = lerp(h, WATER_Y + 0.6, w);
        }
      }
    }
    if (this.sea) h = this.sea.lower(x, y, h, o);
    if (c && c.spit.length) for (const it of c.spit) {
      const dx = it.bx - it.ax, dy = it.by - it.ay, L2 = dx * dx + dy * dy; let t = L2 > 0 ? ((x - it.ax) * dx + (y - it.ay) * dy) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const w = 1 - smooth(0.004, 0.009, Math.hypot(it.ax + dx * t - x, it.ay + dy * t - y));
      if (w > 0 && h < WATER_Y + 0.5) { h = lerp(h, WATER_Y + 0.5, w); o.sand = Math.max(o.sand, w); }
    }
    o.farm = Math.max(o.farm * (1 - o.town) * 0.9, farmNear * 0.95) * (1 - o.road) * (1 - o.sand) * (1 - smooth(25, 60, h)) * (1 - o.street) * (1 - smooth(0.55, 0.95, o.town));
    if (this.looks) this.looks.tint(x, y, o);
    // the built tiles' own edges
    if (this.tiles.length) h = this.toTiles(x, y, h, o);
    // past the drawn land: down into the haze
    const edge = Math.min(x - DOMAIN.x0, DOMAIN.x1 - x, y - DOMAIN.y0, DOMAIN.y1 - y);
    if (edge < 1) h = lerp(Math.min(h, 3), h, smooth(0, 1, edge));
    o.h = h;
    return o;
  }
  height(x, y) { return this.sample(x, y, this.o).h; }
  // o.road alone: most of the land has no road near, and nothing else of the sample is needed to know that (a war camp of 600 tents asks 5 000 times)
  roadAt(x, y) {
    const c = this.cell(x, y); if (c) for (const it of c.road) {
      const dx = it.bx - it.ax, dy = it.by - it.ay, L2 = dx * dx + dy * dy; let t = L2 > 0 ? ((x - it.ax) * dx + (y - it.ay) * dy) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = it.ax + dx * t - x, qy = it.ay + dy * t - y, r = Math.max(it.hw * 1.25, it.hw + 0.03); if (qx * qx + qy * qy <= r * r) return this.sample(x, y, this.o).road;
    }
    return 0;
  }
  // km to the nearest place a mission uses (within 0.15 km; else 1)
  spotDist(x, y) {
    const i = Math.floor(x - DOMAIN.x0), j = Math.floor(y - DOMAIN.y0); let best = 1;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const c = this.cells[(j + dj) * this.nx + (i + di)]; if (!c) continue;
      for (const it of c.spot) { const d = Math.hypot(x - it.ax, y - it.ay); if (d < best) best = d; }
    }
    return best;
  }

  // km to the nearest place a mission uses that must be kept clear of crops, thick forest and bushes (spec.js
  // greenPlace: the others are meant to lie among them), within 0.15 km; else 1
  clearDist(x, y) {
    const i = Math.floor(x - DOMAIN.x0), j = Math.floor(y - DOMAIN.y0); let best = 1;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const c = this.cells[(j + dj) * this.nx + (i + di)]; if (!c) continue;
      for (const it of c.spot) { if (it.green) continue; const d = Math.hypot(x - it.ax, y - it.ay); if (d < best) best = d; }
    }
    return best;
  }
  // a built tile loaded (or gone: edges null): its ground along its four edges, every `step` m, and its colours
  setTile(id, tx, ty, edges, cols) {
    this.tiles = this.tiles.filter((t) => t.id !== id);
    if (edges) this.tiles.push({ id, x: tx, y: ty, edges, cols });
  }
  toTiles(x, y, h, o) {
    let best = null, bd = BLEND;
    for (const t of this.tiles) {
      const cx = clamp(x, t.x, t.x + 1), cy = clamp(y, t.y, t.y + 1), d = Math.hypot(x - cx, y - cy);
      if (d < bd) { bd = d; best = { t, cx, cy }; }
    }
    if (!best) return h;
    const { t, cx, cy } = best;
    // the nearest edge point: on the west or east edge (by y) or the south or north edge (by x)
    let arr, carr, u;
    const ex = Math.min(cx - t.x, t.x + 1 - cx), ey = Math.min(cy - t.y, t.y + 1 - cy);
    if (ex <= ey) { arr = cx - t.x < 0.5 ? t.edges.W : t.edges.E; carr = t.cols && (cx - t.x < 0.5 ? t.cols.W : t.cols.E); u = cy - t.y; }
    else { arr = cy - t.y < 0.5 ? t.edges.S : t.edges.N; carr = t.cols && (cy - t.y < 0.5 ? t.cols.S : t.cols.N); u = cx - t.x; }
    const n = arr.length - 1, f = clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), k = f - i;
    const eh = arr[i] * (1 - k) + arr[i + 1] * k;
    // (a river that runs on past the edge, or beside it, keeps its bed: over the whole 130 m the tile's dry ground filled it)
    const s = smooth(0, lerp(BLEND, 0.02, o.wet), bd);
    if (carr) {
      const j = i * 3, j2 = (i + 1) * 3;
      o.r = lerp(carr[j] * (1 - k) + carr[j2] * k, o.r, s); o.g = lerp(carr[j + 1] * (1 - k) + carr[j2 + 1] * k, o.g, s); o.b = lerp(carr[j + 2] * (1 - k) + carr[j2 + 2] * k, o.b, s);
      o.farm *= s; o.road *= s; o.sand *= s; o.wet *= s;
    }
    o.tile = 1 - s; if (this.looks) { o.gr = lerp(GRASS[0], o.gr, s); o.gg = lerp(GRASS[1], o.gg, s); o.gb = lerp(GRASS[2], o.gb, s); o.cover = lerp(0.5, o.cover, s); }
    return lerp(eh, h, s);
  }
  // is a km point inside a loaded built tile?
  inTile(x, y) { for (const t of this.tiles) if (x >= t.x && x < t.x + 1 && y >= t.y && y < t.y + 1) return t; return null; }
}
export { B as BIOMES, WALLED };
export const hashAt = hash2;
