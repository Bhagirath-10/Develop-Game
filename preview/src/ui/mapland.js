// The land on the pause map (src/ui/map.js), drawn as a painted cloth (docs/design/27-better-map.md, 9.1 and 9.2; package M1): the same land the hero
// walks on (src/land), from the same numbers.
//   the ground     two small pictures made once in the land worker (map_ground.js): colours only, soft
//   all the rest   lines and signs, sharp at every zoom: rivers with their true winding banks, roads by class, trees, hills, snow peaks, fields and dunes as
//                  drawn signs (map_art.js) 26 px apart, towns as their own blocks, bent borders of the regions, names in dark ink
//   not seen yet   unpainted cloth: rivers and king's roads as thin brown lines, the region's name in grey; a lock and the chapter where the story opens it
//   three zooms    Land (under 60 px a km), Country (to 400), Town
//   far realms     Dwaraka, Girivraja and Takshashila are pages of their own: three round pictures at the edge of the Land zoom, a tap turns the page.
//                  (In the game's km they lie east of Panchala, where they are not: the main page shows nothing of them there.)
// Zoomed right out: Bharata (bharata.js) round the Kuru land.
import { geoKm, COAST, LANKA, HIMAVAT, HILLS, DESERT, RIVERS } from './bharata.js';
import { lw, PLACE_HI, FAR_PLACES, LAND_NAMES } from '../land/words.js';
import { FOG_CELL, FOG_NX, FOG_NY, TRAVEL_KINDS } from '../land/explore.js';
import { DOMAIN, LAKES } from '../land/spec.js';
import { coastLine } from '../land/sea.js';
import { vnoise, hash2 } from '../land/noise.js';
import { MAPCOL as C, woodAt } from './map_ground.js';
import { art, drawArt, weave, MAP_ART } from './map_art.js';
import { pieces } from './radar_draw.js';
import { townPlans } from './mappaint.js';

let current = null;
export function setMapLand(land) { current = land ? new MapLand(land) : null; return current; }
export function mapLand() { return current; }

const STEP = 0.015;                              // km between two points of a river's line
const HEART_BOX = [-1, -1, 17, 17];
export const LAND_S = 60, TOWN_S = 400;          // px a km: under the first the Land zoom, over the second the Town zoom
const SERIF = (lang) => (lang === 'hi' ? '"Tiro Devanagari Hindi", "Noto Serif Devanagari", FreeSerif, serif' : 'Georgia, "Noto Serif", "Times New Roman", serif');
const BIG = new Set(['capital', 'city', 'town', 'hill_fort']);
// the far realms: their box in the game's km (regions.json bbox_km; test_mappaint.mjs compares), their town, where its round picture stands
export const REALMS = {
  anarta: { box: [18, 6, 22, 10], town: 'dwaraka', side: -1, at: 0.66, en: ['Dwaraka', 'far in the west'], hi: ['द्वारका', 'दूर पश्चिम में'] },
  gandhara: { box: [18, 0, 22, 4], town: 'takshashila', side: -1, at: 0.36, en: ['Takshashila', 'far in the north-west'], hi: ['तक्षशिला', 'दूर उत्तर-पश्चिम में'] },
  magadha: { box: [18, 12, 22, 16], town: 'girivraja', side: 1, at: 0.72, en: ['Girivraja', 'far in the east'], hi: ['गिरिव्रज', 'दूर पूर्व में'] },
};
const HOME = { en: ['Kuru land', 'back'], hi: ['कुरु देश', 'वापस'], town: 'hastinapura' };
const WORDS = { en: { opens: (n) => `opens in chapter ${n}` }, hi: { opens: (n) => `अध्याय ${n} में खुलेगा` } };
export const realmAt = (x, y) => { for (const [id, r] of Object.entries(REALMS)) if (x > r.box[0] - 0.4 && x < r.box[2] + 0.4 && y > r.box[1] - 0.4 && y < r.box[3] + 0.4) return id; return null; };
const CIRCLE = 25;                               // px: half of a round picture (over 44 px to touch)

// a page's painted land: its box with round corners and a wandering edge
const inPage = (b, X, Y) => { const dx = Math.abs(X - (b[0] + b[2]) / 2) / 2.75, dy = Math.abs(Y - (b[1] + b[3]) / 2) / 2.75; return Math.pow(dx ** 4 + dy ** 4, 0.25) < 0.86 + (vnoise(X * 1.1, Y * 1.1, 91) - 0.5) * 0.34; };
// the borders wander as the ground's own do (LandFn.macro): where the point (x, y) of the plan's straight squares lies on the land
export const bent = (x, y) => { let X = x, Y = y; for (let k = 0; k < 3; k++) { const a = (vnoise(X * 0.9, Y * 0.9, 3) - 0.5) * 0.8, b = (vnoise(X * 0.9 + 7, Y * 0.9 - 3, 4) - 0.5) * 0.8; X = x - a; Y = y - b; } return [X, Y]; };
// the bank of a river where it is w0 m wide, on the side of (ux, uy), m from its middle: the same winding as the ground has (LandFn.sample)
const bankAt = (x, y, ux, uy, w0) => { let d = w0 / 2; for (let k = 0; k < 4; k++) { const X = x + ux * d / 1000, Y = y + uy * d / 1000; const n = Math.max(6, w0 / 2 * (1 + (vnoise(X * 14, Y * 14, 77) - 0.5) * 0.7) + (vnoise(X * 50, Y * 50, 78) - 0.5) * 16) + 7.5; d += (n - d) * 0.6; } return d; };

export class MapLand {
  constructor(land) { this.land = land; this.pics = null; this.painting = null; this.fogN = -1; this.fog = null; this.page = null; this.signs = new Map(); this.squares = new Map(); this.nameBoxes = []; this.kept = []; this.stats = {}; }
  // the ground's two pictures (once; a few seconds in the worker, in the background)
  paint() {
    if (this.pics || this.painting) return this.painting;
    const L = this.land, phone = L.phone;
    // in bands of rows, each after the worker's other work (the chunks round the hero come first)
    const job = async (box, ppk) => {
      const w = Math.round((box[2] - box[0]) * ppk), h = Math.round((box[3] - box[1]) * ppk);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d');
      const band = Math.max(8, Math.round(60000 / w));
      for (let y0 = 0; y0 < h; y0 += band) {
        while (L.worker.busy()) await new Promise((r) => setTimeout(r, 120));
        const bh = Math.min(band, h - y0), top = box[3] - (y0 / h) * (box[3] - box[1]), bot = box[3] - ((y0 + bh) / h) * (box[3] - box[1]);
        const r = await L.worker.run({ type: 'paint', box: [box[0], bot, box[2], top], w, h: bh });
        x.putImageData(new ImageData(new Uint8ClampedArray(r.px.buffer), w, bh), 0, y0);
      }
      return { cv, box };
    };
    const D = [DOMAIN.x0, DOMAIN.y0, DOMAIN.x1, DOMAIN.y1];
    this.painting = (async () => {
      const outer = await job(D, phone ? 5 : 7);
      // the outer picture fades out over its last few km (into the painted Bharata)
      const x = outer.cv.getContext('2d'); const g = x.createRadialGradient(outer.cv.width / 2, outer.cv.height / 2, outer.cv.width * 0.24, outer.cv.width / 2, outer.cv.height / 2, outer.cv.width * 0.5);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(0, 0, outer.cv.width, outer.cv.height); x.globalCompositeOperation = 'source-over';
      this.pics = { outer, heart: null };
      const heart = await job(HEART_BOX, phone ? 24 : 34);
      // (its edges feathered into the picture round it: no hard square)
      { const c = heart.cv, hx = c.getContext('2d'), m = document.createElement('canvas'); m.width = c.width; m.height = c.height; const mx = m.getContext('2d'), f = Math.round(c.width * 0.06);
        mx.filter = `blur(${Math.round(f / 2)}px)`; mx.fillStyle = '#fff'; mx.fillRect(f, f, c.width - 2 * f, c.height - 2 * f);
        hx.globalCompositeOperation = 'destination-in'; hx.drawImage(m, 0, 0); hx.globalCompositeOperation = 'source-over'; }
      this.pics.heart = heart;
      if (this.onPainted) this.onPainted();
      // the rivers' banks too, one at a time, before the map is first opened
      this.riv = this.riv || []; const L2 = [...L.spec.rivers, ...LAKES]; while (this.riv.length < L2.length) { this.river(L2[this.riv.length]); await new Promise((ok) => setTimeout(ok, 60)); }
      return this.pics;
    })().catch(() => { this.painting = null; return null; });
    return this.painting;
  }
  // ---------------------------------------------------------------- the pages
  setPage(id) { if (id === this.page) return false; this.page = REALMS[id] ? id : null; return true; }
  // the page of a place, and the view on it (map.js: to the hero)
  pageFor(p) { this.setPage(realmAt(p.x, p.y)); }
  known(id) { const t = this.land.spec.settlements.find((s) => s.id === REALMS[id].town); return !t || this.land.explore.open(t); }
  minS() { return this.page ? 60 : 2.2; }
  // keeps the view on its page; a jump (a sign chosen from the list) into a far realm turns to its page
  clamp(v, drag = false) {
    const was = this.lastView || v, jump = Math.hypot(v.x - was.x, v.y - was.y) > 0.7, to = realmAt(v.x, v.y);
    if (v.s >= LAND_S && jump && !drag && to !== this.page && (to || this.page)) this.setPage(to);
    if (this.page) { const b = REALMS[this.page].box; v.s = Math.max(60, v.s); v.x = Math.min(b[2] + 0.4, Math.max(b[0] - 0.4, v.x)); v.y = Math.min(b[3] + 0.4, Math.max(b[1] - 0.4, v.y)); }
    else { v.x = Math.min(v.s < LAND_S ? 90 : 17.6, Math.max(-34, v.x)); v.y = Math.min(40, Math.max(-93, v.y)); }
    this.lastView = { x: v.x, y: v.y };
  }
  // where the point p (km) is on the screen of this page; one that lies on another page: at that page's round picture, else null
  spot(M, p) {
    const r = realmAt(p.x, p.y); if (r === this.page) return M.toScreen(p.x, p.y);
    if (M.view.s < 19 && r) { const f = FAR_PLACES.find((q) => q.id === REALMS[r].town), k = geoKm(f.lon, f.lat); return M.toScreen(k.x, k.y); }
    const c = this.circles(M).find((q) => q.to === r); return c ? [c.x + CIRCLE + 10, c.y - 14] : null;
  }
  // the round pictures that turn the page
  circles(M) {
    const { w, h } = M.size, s = M.view.s; if (this.page) return [{ to: null, x: CIRCLE + 12, y: h * 0.5, at: HOME, open: true }];
    if (s < 19 || s >= LAND_S) return [];
    return Object.entries(REALMS).map(([id, r]) => ({ to: id, x: r.side < 0 ? CIRCLE + 12 : w - CIRCLE - (w > 560 ? 70 : 60), y: h * r.at, at: r, open: this.known(id) }));
  }
  drawCircles(ctx, M, lang) {
    for (const c of this.circles(M)) {
      ctx.save(); ctx.beginPath(); ctx.arc(c.x, c.y, CIRCLE, 0, Math.PI * 2); ctx.fillStyle = C.ink; ctx.fill(); ctx.beginPath(); ctx.arc(c.x, c.y, CIRCLE - 1.5, 0, Math.PI * 2); ctx.fillStyle = c.open ? C.gold : C.grey; ctx.fill(); ctx.beginPath(); ctx.arc(c.x, c.y, CIRCLE - 4, 0, Math.PI * 2); ctx.fillStyle = c.open ? C.plain : C.cloth; ctx.fill(); ctx.clip();
      ctx.globalAlpha = c.open ? 1 : 0.45; drawArt(ctx, c.at.town, c.x, c.y + 15, 36, M.dpr || 1, 1); ctx.restore(); if (!c.open) drawArt(ctx, 'lock', c.x + 14, c.y + 22, 13, M.dpr || 1);
      const [a, b] = c.at[lang] || c.at.en, left = c.x < M.size.w / 2; let y = c.y + CIRCLE + 11; const px = lang === 'hi' ? 14 : 13; for (const [t, sz, bold] of [[a, px, '700'], [c.open ? b : this.word(lang).opens(this.opens(c.to)), px, '500']]) { ctx.font = `${bold} ${sz}px ${SERIF(lang)}`; const tw = ctx.measureText(t).width / 2; this.write(ctx, t, left ? Math.max(tw + 5, c.x) : Math.min(M.size.w - tw - 52, c.x), y, { lang, size: sz, bold }); y += 16; }
    }
  }
  opens(id) { const t = this.land.spec.settlements.find((s) => s.id === REALMS[id].town); return (t && t.from) || 1; }
  word(lang) { return WORDS[lang] || WORDS.en; }
  // a tap on the map: true when it turned the page
  tap(M, px, py) {
    const c = this.circles(M).find((q) => Math.hypot(q.x - px, q.y - py) < CIRCLE + 4); if (!c) return false; if (!c.open) return true;
    this.setPage(c.to); const v = M.view; if (c.to) { const b = REALMS[c.to].box; v.x = (b[0] + b[2]) / 2; v.y = (b[1] + b[3]) / 2; v.s = Math.max(62, Math.min(M.size.w, M.size.h) / 4.7); } else { v.x = 8.5; v.y = 8.5; v.s = 46; }
    this.lastView = null; this.clamp(v); M.redraw(); return true;
  }

  // ---------------------------------------------------------------- what he has not seen: unpainted cloth
  // a small picture, a pixel a cell of 250 m: cloth where not seen, clear where seen; on the main page the far realms are never seen
  fogPic() {
    const E = this.land.explore, key = E.rev + '.' + this.page; if (this.fog && this.fogN === key) return this.fog;
    this.fogN = key; const cv = this.fog || document.createElement('canvas'); cv.width = FOG_NX; cv.height = FOG_NY; const x = cv.getContext('2d'), img = x.createImageData(FOG_NX, FOG_NY), d = img.data, col = [1, 3, 5].map((i) => parseInt(C.cloth.slice(i, i + 2), 16)), b = this.page && REALMS[this.page].box;
    for (let j = 0; j < FOG_NY; j++) for (let i = 0; i < FOG_NX; i++) {
      const k = ((FOG_NY - 1 - j) * FOG_NX + i) * 4, X = DOMAIN.x0 + (i + 0.5) * FOG_CELL, Y = DOMAIN.y0 + (j + 0.5) * FOG_CELL, seen = E.seen[j * FOG_NX + i] && (b ? inPage(b, X, Y) : !realmAt(X, Y));
      // (thinning out over the drawn land's last 8 km, as its painting does: no hard square on the map of Bharata)
      const e = Math.min(i, j, FOG_NX - 1 - i, FOG_NY - 1 - j) / (FOG_NX / 8), edge = b ? 1 : Math.min(1, e * e * (3 - 2 * Math.min(1, e)));
      d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; d[k + 3] = seen ? 0 : Math.round(255 * edge);
    }
    x.putImageData(img, 0, 0); this.fog = cv; return cv;
  }
  seen(x, y) { return this.land.explore.seenAt(x, y); }
  // how strong the cloth is at this zoom: none over all Bharata, it comes in as one zooms to the Kuru land
  clothK(s) { return this.page ? 1 : Math.min(1, Math.max(0, (s - 11) / 7)); }
  drawFog(ctx, M) {
    const s = M.view.s, k = this.clothK(s), { w, h } = M.size; if (k > 0) {
      const f = this.fogPic(), D = DOMAIN, [x0, y0] = M.toScreen(D.x0, D.y1), [x1, y1] = M.toScreen(D.x1, D.y0);
      ctx.save(); ctx.globalAlpha = 0.96 * k; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(f, x0, y0, x1 - x0, y1 - y0);
      if (this.page) { ctx.fillStyle = C.cloth; ctx.fillRect(0, 0, w, y0); ctx.fillRect(0, y1, w, h - y1); ctx.fillRect(0, 0, x0, h); ctx.fillRect(x1, 0, w - x1, h); }
      // rivers and king's roads there as thin brown lines, drawn before the painter filled them in
      const L = this.sketch(); this.kmSpace(ctx, M); ctx.lineJoin = ctx.lineCap = 'round'; ctx.strokeStyle = C.sketch; ctx.globalAlpha = 0.75 * k; ctx.lineWidth = 1.3 / s; ctx.stroke(L.bank); ctx.globalAlpha = 0.9 * k; ctx.setLineDash([7 / s, 4 / s]); ctx.stroke(L.road); ctx.setLineDash([]); ctx.restore();
    }
    // the weave of the cloth over all of it
    const p = this.weaveP || (this.weaveP = ctx.createPattern(weave(), 'repeat')); ctx.save(); const d = M.dpr || 1; ctx.scale(1 / d, 1 / d); ctx.fillStyle = p; ctx.fillRect(0, 0, w * d, h * d); ctx.restore();
  }
  // what of the banks and king's roads lies in the unseen land, in km
  sketch() {
    const key = this.land.explore.rev + '.' + this.page; if (this.sk && this.sk.key === key) return this.sk; const S = (this.sk = { key, bank: new Path2D(), road: new Path2D() }), away = (x, y) => !this.seen(x, y) || (!this.page && realmAt(x, y));
    const run = (P, pts) => { let pen = false; for (let i = 0; i < pts.length; i++) { const p = pts[i], on = away(p[0], p[1]); if (on && pen) P.lineTo(p[0], p[1]); else if (on) P.moveTo(p[0], p[1]); pen = on; } };
    for (const r of this.rivers()) for (const side of r.wide ? [r.left, r.right] : [r.mid]) run(S.bank, side.filter((_, i) => i % 5 === 0));
    for (const r of this.land.spec.roads) if (r.cls === 'kings_road' && (this.page ? realmAt(r.pts[0][0], r.pts[0][1]) === this.page : !r.far)) run(S.road, r.pts);
    return S;
  }

  // ---------------------------------------------------------------- the ground (M: the PauseMap: toScreen, view, size)
  drawBase(ctx, M, w, h) {
    const s = M.view.s, Q = this.pics, k0 = M.toKm(0, h), k1 = M.toKm(w, 0), full = (p, m) => p && k0.x > p.box[0] + m && k0.y > p.box[1] + m && k1.x < p.box[2] - m && k1.y < p.box[3] - m; this.nameBoxes = []; this.kept = [];
    // (the near picture alone fills the view: nothing under it is drawn)
    if (!this.page && Q && full(Q.heart, 1)) { this.img(ctx, M, Q.heart); return true; }
    if (this.page || (Q && full(Q.outer, 9))) { ctx.fillStyle = C.plain; ctx.fillRect(0, 0, w, h); }
    else {
      // Bharata: the sea, the land, the mountains, the desert, the rivers (in the colours of the painted land, so the two meet without a seam)
      ctx.fillStyle = C.water; ctx.fillRect(0, 0, w, h);
      for (const P of [COAST, LANKA]) { this.poly(ctx, M, P, C.plain); ctx.strokeStyle = C.wave; ctx.lineWidth = 5; ctx.globalAlpha = 0.35; ctx.stroke(); ctx.globalAlpha = 1; ctx.strokeStyle = C.bank; ctx.lineWidth = 1.5; ctx.stroke(); }
      this.poly(ctx, M, DESERT, C.desert); this.poly(ctx, M, HIMAVAT, '#dfcda8');
      if (s < LAND_S) {
        ctx.lineCap = ctx.lineJoin = 'round'; for (const r of RIVERS) for (const [col, more] of [[C.bank, 1.4], [C.water, 0]]) { ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.2, r.w * s * 0.25) + more; this.line(ctx, M, r.pts); ctx.stroke(); }
        this.bharataSigns(ctx, M, w, h);
      }
    }
    const P = this.paint() && this.pics; if (P && P.outer) this.img(ctx, M, P.outer); if (P && P.heart && !this.page) this.img(ctx, M, P.heart);
    return !!P || this.page !== null;            // (still painting: map.js draws its old base)
  }
  img(ctx, M, p) {
    const [x0, y0] = M.toScreen(p.box[0], p.box[3]), [x1, y1] = M.toScreen(p.box[2], p.box[1]);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(p.cv, x0, y0, x1 - x0, y1 - y0);
  }
  poly(ctx, M, pts, fill) { this.line(ctx, M, pts); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
  line(ctx, M, pts) { ctx.beginPath(); pts.forEach(([lon, lat], i) => { const k = geoKm(lon, lat); const [x, y] = M.toScreen(k.x, k.y); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); }
  kmLine(ctx, M, pts) { ctx.beginPath(); pts.forEach((p, i) => { const [x, y] = M.toScreen(p[0], p[1]); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); }
  // from here on a point is x, y in km (north up)
  kmSpace(ctx, M) { const s = M.view.s, [x, y] = M.toScreen(0, 0); ctx.transform(s, 0, 0, -s, x, y); }
  // the great mountains and hill lines of Bharata as rows of signs
  bharataSigns(ctx, M, w, h) {
    const s = M.view.s, out = [], put = (kind, x, y, size, k) => { if (x > -size && y > -size && x < w + size && y < h + size * 2) out.push([y, kind, x, size, k & 3]); }, D = DOMAIN;
    const inLand = (x, y) => { const [a, b] = M.toScreen(D.x0 + 5, D.y1 - 5), [c, d] = M.toScreen(D.x1 - 5, D.y0 + 5); return this.pics && x > a && x < c && y > b && y < d; };
    const band = HIMAVAT.slice(0, 15).map(([a, b]) => geoKm(a, b)); for (let i = 1; i < band.length; i++) { const a = band[i - 1], b = band[i], n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) * s / 20)); for (let q = 0; q < n; q++) for (let r = 0; r < 3; r++) { const t = (q + hash2(i * 40 + q, r, 5)) / n, [x, y] = M.toScreen(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t + 1.2 + r * 2.6); if (!inLand(x, y)) put('peak', x, y, 20 + hash2(q, i, r) * 9, q + r); } }
    for (const [li, H] of HILLS.entries()) for (let i = 1; i < H.length; i++) { const a = geoKm(...H[i - 1]), b = geoKm(...H[i]), n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) * s / 19)); for (let q = 0; q < n; q++) { const t = (q + 0.5) / n, [x, y] = M.toScreen(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t + (hash2(q, i, li) - 0.5) * 0.8); if (!inLand(x, y)) put(li === 2 ? 'hill_rock' : 'hill_wood', x, y, 17, q); } }
    out.sort((a, b) => a[0] - b[0]); for (const [y, kind, x, size, k] of out) drawArt(ctx, kind, x, y, size, M.dpr || 1, k);
  }

  // ---------------------------------------------------------------- the rivers: their true banks, once, in km
  rivers() { const L = [...this.land.spec.rivers, ...LAKES], out = this.riv || (this.riv = []); while (out.length < L.length) this.river(L[out.length]); return out; }
  river(r) {
    const mid = [], left = [], right = [], P = r.pts; let wide = 0; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP)); for (let k = 0; k < n; k++) { const t = k / n; mid.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); } } mid.push(P[P.length - 1]);
    for (let i = 0; i < mid.length; i++) { const a = mid[Math.max(0, i - 2)], b = mid[Math.min(mid.length - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = -(b[1] - a[1]) / l, uy = (b[0] - a[0]) / l, [x, y, w0] = mid[i]; wide = Math.max(wide, w0); for (const [side, s] of [[left, 1], [right, -1]]) { const d = bankAt(x, y, ux * s, uy * s, w0) / 1000; side.push([x + ux * s * d, y + uy * s * d]); } }
    const q = { id: r.id, name: r.name, mid, left, right, wide: wide > 90, lake: !r.name, w: wide }; for (const [k, step] of [['fine', 1], ['far', 10]]) { const p = (q[k] = new Path2D()), L = left.filter((_, i) => i % step === 0), R = right.filter((_, i) => i % step === 0).reverse(); for (const S of [L, R]) { p[S === L ? 'moveTo' : 'lineTo'](...S[0]); for (let i = 1; i < S.length - 1; i++) p.quadraticCurveTo(S[i][0], S[i][1], (S[i][0] + S[i + 1][0]) / 2, (S[i][1] + S[i + 1][1]) / 2); p.lineTo(...S[S.length - 1]); } p.closePath(); }
    const xs = left.concat(right); q.box = [Math.min(...xs.map((p) => p[0])), Math.min(...xs.map((p) => p[1])), Math.max(...xs.map((p) => p[0])), Math.max(...xs.map((p) => p[1]))]; this.riv.push(q);
  }
  drawRivers(ctx, M, w, h) {
    const s = M.view.s, list = this.rivers().filter((r) => this.inView(M, w, h, r.box, 10)), part = s < 90 ? 'far' : 'fine', thin = s < 200 ? 1.5 : 0.3; ctx.save(); this.kmSpace(ctx, M); ctx.lineJoin = 'round';
    ctx.strokeStyle = C.bank; ctx.lineWidth = (thin + 2.6) / s; for (const r of list) ctx.stroke(r[part]);
    ctx.fillStyle = ctx.strokeStyle = C.water; ctx.lineWidth = thin / s; for (const r of list) { ctx.fill(r[part]); ctx.stroke(r[part]); }
    // the sea at Dwaraka, light lines along its shore
    if (!this.sea) { const P = coastLine(), p = this.sea = { path: new Path2D(), box: [0, 1].map((k) => Math.min(...P.map((q) => q[k]))).concat([0, 1].map((k) => Math.max(...P.map((q) => q[k])))) }; P.forEach((q, i) => p.path[i ? 'lineTo' : 'moveTo'](q[0], q[1])); p.path.closePath(); }
    if (this.page === 'anarta' && this.inView(M, w, h, this.sea.box, 10)) { const p = this.sea.path; ctx.strokeStyle = C.bank; ctx.lineWidth = (thin + 2.6) / s; ctx.stroke(p); ctx.fillStyle = C.water; ctx.fill(p); if (s > 60) { ctx.save(); ctx.clip(p); ctx.strokeStyle = C.wave; ctx.globalAlpha = 0.5; ctx.lineWidth = 9 / s; ctx.stroke(p); ctx.strokeStyle = C.water; ctx.globalAlpha = 1; ctx.lineWidth = 6.4 / s; ctx.stroke(p); ctx.restore(); } }
    // light lines along the stream, where the water is wide enough on the screen
    ctx.strokeStyle = C.wave; ctx.lineWidth = 1.1 / s; ctx.lineCap = 'round'; const [k0, k1] = [M.toKm(0, h), M.toKm(w, 0)];
    for (const r of list) { if (r.w * s / 1000 < 9) continue; const n = Math.min(5, Math.max(1, Math.round(r.w * s / 1000 / 17))); for (let q = 0; q < n; q++) { const f = n === 1 ? 0 : (q / (n - 1) - 0.5) * 0.62; ctx.setLineDash([(8 + (q % 2) * 5) / s, (13 + q * 3) / s]); ctx.lineDashOffset = q * 9 / s; ctx.beginPath(); let pen = false; const step = s < 90 ? 8 : s < 300 ? 4 : 2;
      for (let i = 0; i < r.mid.length; i += step) { const a = r.mid[i], on = a[0] > k0.x - 0.3 && a[0] < k1.x + 0.3 && a[1] > k0.y - 0.3 && a[1] < k1.y + 0.3 && a[2] * s / 1000 > 8; if (on) { const L = r.left[i], R = r.right[i], g = f + 0.5, x = R[0] + (L[0] - R[0]) * g, y = R[1] + (L[1] - R[1]) * g; if (pen) ctx.lineTo(x, y); else ctx.moveTo(x, y); } pen = on; } ctx.stroke(); } }
    ctx.restore();
  }
  inView(M, w, h, b, m = 0) { const [x0, y0] = M.toScreen(b[0], b[3]), [x1, y1] = M.toScreen(b[2], b[1]); return x1 > -m && y1 > -m && x0 < w + m && y0 < h + m; }

  // ---------------------------------------------------------------- the roads he has seen
  roads() {
    const key = this.land.explore.rev + '.' + this.page; if (this.rd && this.rd.key === key) return this.rd; const R = (this.rd = { key });
    for (const r of this.land.spec.roads) {
      const far = realmAt(r.pts[0][0], r.pts[0][1]) || (r.far && 'far'); if (this.page ? far !== this.page : far) continue; const P = R[r.cls] || (R[r.cls] = new Path2D()); let pen = false, q = null;
      for (const p of r.pts) { const on = this.seen(p[0], p[1]); if (on || pen) { if (pen) P.lineTo(p[0], p[1]); else { P.moveTo(...(q || p)); P.lineTo(p[0], p[1]); } } pen = on; q = [p[0], p[1]]; }
    }
    return R;
  }
  drawRoads(ctx, M) {
    const s = M.view.s, R = this.roads(), pen = (p, col, w, dash) => { if (!p) return; ctx.setLineDash(dash ? dash.map((d) => d / s) : []); ctx.strokeStyle = col; ctx.lineWidth = w / s; ctx.stroke(p); }; ctx.save(); this.kmSpace(ctx, M); ctx.lineJoin = ctx.lineCap = 'round';
    const m = s / 1000; if (s >= 260) pen(R.track, C.road, Math.max(1.1, 2.4 * m), [5, 4]);
    if (s >= LAND_S) { pen(R.pilgrim_path, C.road, Math.max(1.8, 2 * m), [0.1, 4.5]); const w = Math.max(2, 3.8 * m); if (s >= TOWN_S) { pen(R.village_track, C.road, w + 2.4); pen(R.village_track, '#e8d3a0', w); } else pen(R.village_track, C.road, w); }
    const w = Math.max(s < LAND_S ? 1.6 : 2.6, 7.2 * m); pen(R.kings_road, C.kingEdge, w + (s < LAND_S ? 1.8 : 2.8)); pen(R.kings_road, C.king, w); ctx.restore();
  }

  // ---------------------------------------------------------------- trees, hills, fields, dunes: signs on a fixed net, so they stay where they are when the map is moved
  // a block of 8 x 8 cells of the net n (a cell: 2^n km): [x, y (km), kind, size (1: as wide as a cell of 26 px), look]
  block(n, bx, by) {
    const key = n + '.' + bx + '.' + by; let l = this.signs.get(key); if (l) return l; if (this.signs.size > 900) this.signs.clear(); this.signs.set(key, (l = []));
    const fn = this.land.fn, c = 2 ** n, o = {}, D = DOMAIN;
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
      const I = bx * 8 + i, J = by * 8 + j, H = (k) => hash2(I, J, 900 + k), x = (I + 0.18 + H(1) * 0.64) * c, y = (J + 0.18 + H(2) * 0.64) * c; if (x < D.x0 + 1 || y < D.y0 + 1 || x > D.x1 - 1 || y > D.y1 - 1) continue;
      fn.sample(x, y, o); const look = Math.floor(H(3) * 4), wood = woodAt(o, x, y), far = this.tooNear(x, y, c * 0.36); if (far === 2 || o.town > 0.35 || o.wet > 0.5) continue;
      const even = !((I + J) & 1) && !(J & 1), hills = o.amp > 25 || o.mtn > 0.2;
      if (o.h > 2200) { if (even || H(4) < 0.35) l.push([x, y, 'peak', 1.5 + H(5) * 0.6, look]); continue; }
      if (hills && even && far < 1 && o.h > 14 && H(4) < (n < -4 ? 0.2 : 0.8)) { l.push([x, y, o.forest > 0.3 ? 'hill_wood' : 'hill_rock', 0.75 + H(5) * 0.55 + Math.min(0.6, o.h / 260), look]); continue; }
      if (H(6) < wood * 0.92) { if (far) continue; l.push([x, y, o.mtn > 0.2 || o.amp > 100 ? 'pine' : o.dune > 0.5 ? 'thorn' : this.coast(x, y) ? 'palm' : 'crown', 0.5 + H(5) * 0.2, look]); continue; }
      if (far) continue; const q = H(7);
      if (o.gully > 0.5) { if (q < 0.5) l.push([x, y, 'gully', 0.75, look]); } else if (o.dune > 0.5) { if (q < 0.55) l.push([x, y, q < 0.06 ? 'thorn' : 'dune', q < 0.06 ? 0.5 : 0.95, look]); }
      else if (o.farm > 0.5) { if (q < 0.3) l.push([x, y, 'field', 0.8, look]); else if (q > 0.95) l.push([x, y, 'crown', 0.5, look]); } else if (o.forest > 0.05 && q < 0.13) l.push([x, y, o.dune > 0.2 ? 'thorn' : 'crown', 0.5, look]); else if (q > 0.84) l.push([x, y, 'tuft', 0.4, look]);
    }
    return l;
  }
  coast(x, y) { const b = REALMS.anarta.box; return x > b[0] - 1 && x < b[2] + 1 && y > b[1] - 1 && y < b[3] + 1; }
  // 2: in a river, a road or a village; 1: beside one (r km)
  tooNear(x, y, r) {
    const c = this.land.fn.cell(x, y); if (!c) return 0; const D = (it) => { const dx = it.bx - it.ax, dy = it.by - it.ay, L = dx * dx + dy * dy, t = L > 0 ? Math.min(1, Math.max(0, ((x - it.ax) * dx + (y - it.ay) * dy) / L)) : 0; return [Math.hypot(it.ax + dx * t - x, it.ay + dy * t - y), t]; }; let n = 0;
    for (const it of c.riv) { const [d, t] = D(it), w = it.wa + (it.wb - it.wa) * t; if (d < w + 0.01) return 2; if (d < w + r) n = 1; } for (const it of c.road) { const d = D(it)[0]; if (d < 0.006) return 2; if (d < r) n = 1; } for (const it of c.sett) if (it.s) { const d = Math.hypot(x - it.ax, y - it.ay); if (d < it.s.size * 0.4) return 2; if (d < it.s.size * 0.4 + r) n = 1; }
    return n;
  }
  drawSigns(ctx, M, w, h) {
    const s = M.view.s; if (s < 9) return; const n = Math.max(-5.0, Math.round(Math.log2(27 / s))), c = 2 ** n, unit = c * s, b = 8 * c, list = [], [k0, k1] = [M.toKm(-30, h + 40), M.toKm(w + 30, -10)], cover = this.clothK(s) > 0.8;
    for (let by = Math.floor(k0.y / b); by <= Math.floor(k1.y / b); by++) for (let bx = Math.floor(k0.x / b); bx <= Math.floor(k1.x / b); bx++) for (const q of this.block(n, bx, by)) if (q[0] > k0.x && q[0] < k1.x && q[1] > k0.y && q[1] < k1.y && (!cover || this.seenBy(q[0], q[1]))) list.push(q);
    for (const f of this.forms(M, w, h)) list.push(f);
    list.sort((a, b2) => b2[1] - a[1]); this.stats.signs = list.length; const dpr = M.dpr || 1, k = Math.min(1.7, Math.max(0.8, unit / 27)) * 26;
    for (const [x, y, kind, size, look, px] of list) { const [X, Y] = M.toScreen(x, y); drawArt(ctx, kind, X, Y, px || Math.round(size * k), dpr, look); }
  }
  // seen, or beside what is seen (a sign stands half in the cloth, not cut)
  seenBy(x, y) { if (!this.page && realmAt(x, y)) return false; return this.seen(x, y); }
  // the named hills (land/forms.js, package M5: spec.forms, as docs/design/27/landforms.json), each with its own sign, larger than the rest
  hills() { return this.land.spec.forms || []; }
  forms(M, w, h) {
    const s = M.view.s, out = []; if (s < 40) return out; for (const f of this.hills()) { const p = f.pts[Math.floor((f.pts.length - 1) / 2)], n = Math.max(1, f.pts.length > 1 ? 2 : 1); if (!this.seenBy(p[0], p[1]) || (realmAt(p[0], p[1]) !== this.page)) continue; const px = Math.min(74, Math.max(26, f.r * s * 1.5)) * (0.8 + Math.min(0.4, f.h / 200)); for (let i = 0; i < n; i++) { const q = f.pts[i ? f.pts.length - 1 : 0]; out.push([q[0], q[1] - px * 0.25 / s, MAP_ART['hill_' + f.look] ? 'hill_' + f.look : 'hill_rock', 1, i, Math.round(px)]); } }
    return out;
  }

  // ---------------------------------------------------------------- the towns: their own blocks at every zoom from 60 on
  drawVectors(ctx, M, w, h) {
    const s = M.view.s; this.lang = M.o && M.o.lang ? M.o.lang() : 'en'; this.drawRivers(ctx, M, w, h); if (s >= 19) this.drawRoads(ctx, M); this.drawSigns(ctx, M, w, h); if (s >= LAND_S) this.drawTowns(ctx, M, w, h);
    // fords: stepping stones
    if (s >= 250) for (const f of this.land.spec.fords) { if (!this.seen(f.x, f.y) || realmAt(f.x, f.y) !== this.page) continue; const [x, y] = M.toScreen(f.x, f.y); if (x < -10 || y < -10 || x > w + 10 || y > h + 10) continue; ctx.fillStyle = C.light; ctx.strokeStyle = C.ink; ctx.lineWidth = 1.4; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.arc(x + k * 5, y, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); } }
  }
  builtTown(name) { const P = townPlans(), W = P && P.wall; return W && W.find((q) => q.name === name); }
  drawTowns(ctx, M, w, h) {
    const s = M.view.s, L = this.land, P = townPlans(); if (P && !P.wall && !P.job) P.load((id) => { if (this.pm && (!id || this.inView(this.pm, this.pm.size.w, this.pm.size.h, [Number(id.slice(2, 4)), Number(id.slice(5, 7)), Number(id.slice(2, 4)) + 1, Number(id.slice(5, 7)) + 1]))) this.pm.redraw(); });
    // the ground inside the walls, the moat, the wall with its gates
    for (const t of L.spec.settlements) {
      if (!t.walled || (/fort/.test(t.kind) && s < 110) || realmAt(t.x, t.y) !== this.page || !this.shows(t)) continue; const own = this.builtTown(t.name), b = own ? own.box : [t.x - t.wallS, t.y - t.wallS, t.x + t.wallS, t.y + t.wallS]; if (!this.inView(M, w, h, b, 60)) continue;
      const [x0, y0] = M.toScreen(b[0], b[3]), [x1, y1] = M.toScreen(b[2], b[1]), W = x1 - x0, H = y1 - y0, m = s / 1000, moat = Math.max(2.4, 20 * m), off = Math.max(3, 23 * m), wl = Math.max(2.6, 7 * m), gap = Math.max(5, 22 * m), g = own ? own.gates.map((q) => M.toScreen(q[0], q[1])) : [[x0, (y0 + y1) / 2], [x1, (y0 + y1) / 2], [(x0 + x1) / 2, y0], [(x0 + x1) / 2, y1]];
      ctx.lineJoin = 'miter'; if (t.kind !== 'hill_fort' && s >= 110) { ctx.strokeStyle = C.bank; ctx.lineWidth = moat + 1.6; ctx.strokeRect(x0 - off, y0 - off, W + 2 * off, H + 2 * off); ctx.strokeStyle = C.water; ctx.lineWidth = moat; ctx.strokeRect(x0 - off, y0 - off, W + 2 * off, H + 2 * off); ctx.fillStyle = C.street; for (const [X, Y] of g) ctx.fillRect(X - (Math.abs(X - x0) < 9 || Math.abs(X - x1) < 9 ? off + moat : gap / 2), Y - (Math.abs(X - x0) < 9 || Math.abs(X - x1) < 9 ? gap / 2 : off + moat), Math.abs(X - x0) < 9 || Math.abs(X - x1) < 9 ? 2 * (off + moat) : gap, Math.abs(X - x0) < 9 || Math.abs(X - x1) < 9 ? gap : 2 * (off + moat)); }
      ctx.fillStyle = C.street; ctx.fillRect(x0, y0, W, H); this.after = this.after || []; this.after.push(() => { ctx.lineJoin = 'miter'; ctx.strokeStyle = C.wall; ctx.lineWidth = wl; ctx.strokeRect(x0, y0, W, H); ctx.fillStyle = C.gold; ctx.strokeStyle = C.wall; ctx.lineWidth = 1.2; for (const [X, Y] of g) { const r = Math.max(2.6, 9 * m); ctx.fillRect(X - r, Y - r, 2 * r, 2 * r); ctx.strokeRect(X - r, Y - r, 2 * r, 2 * r); } });
    }
    const [k0, k1] = [M.toKm(0, h), M.toKm(w, 0)], want = [], up = Math.min(7, Math.max(s < 110 ? 0 : 1, s * 0.0042)), S = [];
    for (let y = Math.floor(k0.y); y <= Math.floor(k1.y); y++) for (let x = Math.floor(k0.x); x <= Math.floor(k1.x); x++) { if (realmAt(x + 0.5, y + 0.5) !== this.page) continue; const q = this.square(x, y, want, s); if (q) S.push([q, ...M.toScreen(x, y)]); }
    const lay = (part, col, dy = 0, edge = null) => { for (const [q, X, Y] of S) for (const p of [q[part]]) if (p) { ctx.save(); ctx.transform(s / 1000, 0, 0, s / 1000, X, Y - dy); ctx.fillStyle = col; ctx.fill(p); if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 0.9 * 1000 / s; ctx.stroke(p); } ctx.restore(); } };
    // fields of the built tiles: patches with furrows
    if (s >= 160) for (const [q, X, Y] of S) for (const f of q.fields || []) { ctx.save(); ctx.transform(s / 1000, 0, 0, s / 1000, X, Y); ctx.translate(f[0], f[1]); ctx.rotate(f[4]); ctx.fillStyle = C.field; ctx.fillRect(-f[2] / 2, -f[3] / 2, f[2], f[3]); ctx.strokeStyle = 'rgba(140,112,52,0.6)'; ctx.lineWidth = 1000 / s; ctx.beginPath(); for (let u = -f[2] / 2 + 3; u < f[2] / 2; u += Math.max(4, 5000 / s)) { ctx.moveTo(u, -f[3] / 2 + 1); ctx.lineTo(u, f[3] / 2 - 1); } ctx.stroke(); ctx.restore(); }
    lay('street', C.street); if (s >= TOWN_S) lay('road', C.king); lay('pool', C.water); const line = s >= 300 ? 'rgba(90,58,34,0.7)' : null;
    // each house block: its side to the south, its lighter roofs a little higher
    lay('wall', C.wall); lay('block', C.side, 0, line); if (s >= 330) lay('hut', '#8a6638', 0, line); lay('gold', C.goldSide, 0, line); if (up) { lay('block', C.top, up, line); if (s >= 330) lay('hut', '#c49a5c', up * 0.7, line); lay('gold', C.gold, up * 1.3, C.wall); }
    if (this.after) { for (const f of this.after) f(); this.after = null; }
    // the town's own trees
    if (s >= 800) for (const [q, X, Y] of S) for (const t of q.trees || []) { if (t[2]) continue; const x = X + t[0] * s / 1000, y = Y + t[1] * s / 1000; if (x > -20 && y > -20 && x < w + 20 && y < h + 20) drawArt(ctx, 'crown', x, y, Math.min(26, Math.max(6, 9 * s / 1000)), M.dpr || 1, (t[0] * 7 | 0) & 3); }
    // a village from afar: three huts
    if (s < 330) for (const t of L.spec.settlements) if (!t.walled && !t.name && this.seen(t.x, t.y) && realmAt(t.x, t.y) === this.page && this.inView(M, w, h, [t.x, t.y, t.x, t.y], 16) && s >= 90) { const [x, y] = M.toScreen(t.x, t.y); drawArt(ctx, t.kind === 'herders_camp' ? 'herders_camp' : 'village', x, y + 8, 18, M.dpr || 1); }
    this.stats.want = want.length; if (want.length) this.make(want);
  }
  // is this town on the map: the big ones always, the others once seen
  shows(t) { return realmAt(t.x, t.y) === this.page && this.land.explore.onMap(t) && (BIG.has(t.kind) || this.seen(t.x, t.y)); }
  // the outlines of a square of 1 km: the round map's own where it has them (the houses as they stand), a built tile's plan, a town of the land
  square(x, y, want, s) {
    const id = x + ',' + y, P = pieces(), T = townPlans(), t = T && T.tileOf(x, y), near = P && P.map.get(id), plan = t && T.plan(t.id);
    if (t) { if (near && near.block && this.land.world.tileAt(x + 0.5, y + 0.5)) return { ...near, fields: plan && plan.fields, trees: plan && plan.trees, hut: null }; return plan; }
    const S = this.land.spec.settlements.filter((q) => { const R = (q.walled ? q.wallS : q.size * 0.6) + 0.05; return q.x + R > x && q.x - R < x + 1 && q.y + R > y && q.y - R < y + 1 && !(T && T.tileOf(Math.floor(q.x), Math.floor(q.y))) && (q.walled ? this.shows(q) : s >= 330 && this.seen(q.x, q.y)); }); if (!S.length || !P) return null;
    const key = S.map((q) => q.id + this.land.towns.time(q)).join(), have = this.squares.get(id); if (!have || have.key !== key) want.push({ x, y, S, key, id }); return have || null;
  }
  // the missing squares, nearest the middle first, a few ms at a time while the map is open
  make(want) {
    if (this.card) { const P = pieces(); for (const q of want.slice(0, 4)) { const g = P.plan(q.x, q.y, q.S, { key: q.key }); let r; while (!(r = g.next()).done); this.squares.set(q.id, r.value); } return; }          // (the goal's card is drawn once)
    this.want = want; if (this.busy) return; this.busy = true; const P = pieces();
    const go = () => { const t0 = performance.now(); for (;;) { if (!this.job) { const v = this.pm && this.pm.view, l = this.want || []; if (!v || !l.length) { this.busy = false; return; } l.sort((a, b) => Math.hypot(a.x + 0.5 - v.x, a.y + 0.5 - v.y) - Math.hypot(b.x + 0.5 - v.x, b.y + 0.5 - v.y)); const q = l.shift(); this.job = { q, gen: P.plan(q.x, q.y, q.S, { key: q.key }) }; }
      const r = this.job.gen.next(); if (r.done) { if (this.squares.size > 24) this.squares.delete(this.squares.keys().next().value); this.squares.set(this.job.q.id, r.value); this.job = null; this.want = null; this.stats.squares = (this.stats.squares || 0) + 1; if (this.pm) this.pm.redraw(); } if (performance.now() - t0 > 7) break; } setTimeout(go, 0); };
    setTimeout(go, 0);
  }

  // ---------------------------------------------------------------- the regions: bent borders in red ink, names, the lock (list: ui_data.map.regions; map.js)
  borders(list) {
    if (this.bd) return this.bd; const lines = new Map(), P = (this.bd = new Path2D()), add = (vert, at, a, b) => { const k = (vert ? 'v' : 'h') + at.toFixed(2); let l = lines.get(k); if (!l) lines.set(k, (l = { vert, at, runs: [] })); l.runs.push([a, b]); };
    for (const r of list) if (r.map === 'heartland') { const [x0, y0, x1, y1] = r.bbox; add(true, x0, y0, y1); add(true, x1, y0, y1); add(false, y0, x0, x1); add(false, y1, x0, x1); }
    // (two lands share a border: drawn once)
    for (const l of lines.values()) { l.runs.sort((a, b) => a[0] - b[0]); const m = []; for (const q of l.runs) { const e = m[m.length - 1]; if (e && q[0] <= e[1] + 0.01) e[1] = Math.max(e[1], q[1]); else m.push(q.slice()); } for (const [a, b] of m) for (let t = a, i = 0; ; t = Math.min(b, t + 0.08), i++) { const p = bent(l.vert ? l.at : t, l.vert ? t : l.at); if (i) P.lineTo(...p); else P.moveTo(...p); if (t >= b) break; } }
    return P;
  }
  marksOf(M, marks) { for (const c of this.circles(M)) marks.push({ x: c.x, y: c.y, r: CIRCLE + 3, ui: true }); }
  // ui: the map's buttons and all signs as marks { x, y, r }: no name under them
  drawRegions(ctx, M, w, h, list, chapter, lang, names, ui = []) {
    const s = M.view.s; for (const c of this.circles(M)) { this.kept.push([c.x - 62, c.y - CIRCLE - 4, c.x + 62, c.y + CIRCLE + 36]); }
    for (const o of ui) this.kept.push([o.x - o.r, o.y - o.r, o.x + o.r, o.y + o.r]); this.kept.push([0, h - 34, 200, h], [w - 44, 0, w, 44]); if (this.page) { this.drawNames(ctx, M, w, h, lang, names); this.drawCircles(ctx, M, lang); return; }
    if (s >= 15 && s < 1200) { ctx.save(); this.kmSpace(ctx, M); ctx.strokeStyle = C.border; ctx.globalAlpha = Math.min(0.8, (s - 10) / 20); ctx.lineWidth = 2 / s; ctx.lineCap = 'round'; ctx.setLineDash([0.1 / s, 5.5 / s]); ctx.stroke(this.borders(list)); ctx.restore(); }
    if (names && s >= 30 && s < TOWN_S) this.regionNames(ctx, M, w, h, list, chapter, lang);
    this.drawNames(ctx, M, w, h, lang, names); this.drawCircles(ctx, M, lang);
  }
  // the name of each region in the largest free room near its middle; grey while he has not been there, a lock while the story has not opened it
  regionNames(ctx, M, w, h, list, chapter, lang) {
    const s = M.view.s, sz = Math.round(Math.min(20, Math.max(lang === 'hi' ? 14 : 13, s * 0.09))), towns = this.land.spec.settlements.filter((t) => t.name && BIG.has(t.kind) && this.shows(t)), W = this.word(lang);
    for (const t of towns) { const [x, y] = M.toScreen(t.x, t.y); this.kept.push(s < 110 ? [x - 62, y - 46, x + 62, y + 30] : [x - Math.max(50, t.size * s * 0.5), y - Math.max(26, t.size * s * 0.5), x + Math.max(50, t.size * s * 0.5), y + Math.max(26, t.size * s * 0.5)]); }
    for (const r of list) {
      if (r.map !== 'heartland' || towns.some((t) => t.region === r.id && (t.name === r.name.en || PLACE_HI[t.id] === r.name.hi))) continue;          // (a region named after its town: the town's name is there)
      const [x0, y0] = M.toScreen(r.bbox[0], r.bbox[3]), [x1, y1] = M.toScreen(r.bbox[2], r.bbox[1]); if (x1 < 0 || y1 < 0 || x0 > w || y0 > h) continue;
      const shut = (r.chapter || 1) > chapter, text = lang === 'hi' ? r.name.hi || r.name.en : r.name.en, been = this.been(r), wide = x1 - x0; ctx.font = `italic 600 ${sz}px ${SERIF(lang)}`;
      const lines = this.wrap(ctx, text, Math.max(70, wide * 0.9)), tw = Math.max(...lines.map((t) => ctx.measureText(t).width)), lockW = shut ? (ctx.font = `500 ${lang === 'hi' ? 14 : 13}px ${SERIF(lang)}`, ctx.measureText(W.opens(r.chapter)).width + 16) : 0, bw = Math.max(tw, lockW), bh = lines.length * sz * 1.15 + (shut ? 18 : 0); if (bw > wide * 1.35 + 10) continue;
      let at = null; for (const [u, v] of [[0.5, 0.5], [0.5, 0.35], [0.5, 0.65], [0.5, 0.22], [0.5, 0.8], [0.35, 0.5], [0.65, 0.5], [0.35, 0.3], [0.65, 0.3], [0.35, 0.72], [0.65, 0.72]]) { const X = Math.min(w - bw / 2 - 6, Math.max(bw / 2 + 6, x0 + wide * u)), Y = y0 + (y1 - y0) * v; if (X < x0 || X > x1 || Y - bh / 2 < 4 || Y + bh / 2 > h - 4) continue; if (this.room([X - bw / 2 - 3, Y - bh / 2 - 2, X + bw / 2 + 3, Y + bh / 2 + 2])) { at = [X, Y]; break; } }
      if (!at) continue; let y = at[1] - bh / 2 + sz * 0.57; for (const t of lines) { this.write(ctx, t, at[0], y, { lang, size: sz, bold: '600', slant: true, col: been && !shut ? C.ink : C.grey, space: 0.5 }); y += sz * 1.15; }
      if (shut) { drawArt(ctx, 'lock', at[0] - lockW / 2 + 6, y + 6, 11, M.dpr || 1); this.write(ctx, W.opens(r.chapter), at[0] + 7, y + 1, { lang, size: 13, bold: '500', col: C.grey }); }
    }
  }
  wrap(ctx, text, max) { const out = []; let line = ''; for (const t of text.split(' ')) { const n = line ? line + ' ' + t : t; if (line && ctx.measureText(n).width > max) { out.push(line); line = t; } else line = n; } out.push(line); return out; }
  been(r) { const [x0, y0, x1, y1] = r.bbox; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) if (this.seen(x0 + (x1 - x0) * (i + 0.5) / 5, y0 + (y1 - y0) * (j + 0.5) / 5)) return true; return false; }
  // free room for a name: taken when it is
  room(b) { const on = (t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]; if (this.nameBoxes.some(on) || this.kept.some(on)) return false; this.nameBoxes.push(b); return true; }
  // dark ink with a light edge
  write(ctx, t, x, y, { lang = 'en', size = 13, bold = '600', slant = false, col = C.ink, edge = C.light, space = 0, w = 3 } = {}) { if (lang === 'hi') { space = 0; size = Math.max(14, size); } ctx.font = `${slant && lang !== 'hi' ? 'italic ' : ''}${bold} ${size}px ${SERIF(lang)}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; if ('letterSpacing' in ctx) ctx.letterSpacing = space + 'px'; ctx.strokeStyle = edge; ctx.lineWidth = w; ctx.strokeText(t, x, y); ctx.fillStyle = col; ctx.fillText(t, x, y); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; }
  // the names of the rivers along their stream, of the hills over them
  drawNames(ctx, M, w, h, lang, names) {
    const s = M.view.s; if (!names || s < 22) return; const size = lang === 'hi' ? 15 : 14;
    if (!this.page) for (const r of this.rivers()) {
      if (r.lake || !this.inView(M, w, h, r.box) || (s < LAND_S && r.w < 100)) continue; const t = lang === 'hi' ? RIVER_HI[r.id] || r.name : r.name, wide = r.w * s / 1000 > 22, text = wide ? t.toUpperCase() : t; ctx.font = `600 ${size}px ${SERIF(lang)}`; const space = wide ? 3 : 0.5, tw = ctx.measureText(text).width + text.length * space;
      // (its longest straight piece in view, one name each 520 px)
      let last = null; const step = Math.max(1, Math.round(0.06 * 100 / s / STEP)), half = Math.max(1, Math.round(tw / 2 / s / STEP)); for (let i = half; i < r.mid.length - half; i += step) { const p = r.mid[i], [x, y] = M.toScreen(p[0], p[1]); if (x < tw / 2 + 8 || y < tw / 2 + 8 || x > w - tw / 2 - 60 || y > h - tw / 2 - 8 || (last && Math.hypot(x - last[0], y - last[1]) < 520)) continue;
        const a = r.mid[i - half], b = r.mid[i + half], A = M.toScreen(a[0], a[1]), B = M.toScreen(b[0], b[1]), L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < tw * 0.9 || Math.abs((x - A[0]) * (B[1] - A[1]) - (y - A[1]) * (B[0] - A[0])) / L > 6) continue; let g = Math.atan2(B[1] - A[1], B[0] - A[0]); if (g > Math.PI / 2 + 0.05) g -= Math.PI; if (g < -Math.PI / 2 + 0.05) g += Math.PI;
        const wpx = p[2] * s / 1000, off = wpx > size + 5 ? 0 : wpx / 2 + size * 0.75, X = x + Math.sin(g) * off, Y = y - Math.cos(g) * off, bx = Math.abs(Math.cos(g)) * tw / 2 + 9, by = Math.abs(Math.sin(g)) * tw / 2 + 9; if (!this.room([X - bx, Y - by, X + bx, Y + by])) continue;
        ctx.save(); ctx.translate(X, Y); ctx.rotate(g); this.write(ctx, text, 0, 0, off ? { lang, size, space, slant: true, col: this.seenBy(p[0], p[1]) ? C.bank : C.grey } : { lang, size, space, col: this.seenBy(p[0], p[1]) ? '#ffffff' : C.grey, edge: this.seenBy(p[0], p[1]) ? C.bank : C.light, w: 2.4 }); ctx.restore(); last = [x, y]; if (s < 120) break; }
    }
    // the sea at Dwaraka
    { const [x, y] = M.toScreen(18.05, 9.2), t = lang === 'hi' ? 'सागर' : 'SEA', space = lang === 'hi' ? 0.5 : 4; ctx.font = `600 ${size}px ${SERIF(lang)}`; const hw = (ctx.measureText(t).width + t.length * space) / 2 + 4; if (this.page === 'anarta' && x > hw && y > 20 && x < w - hw && y < h - 20 && this.room([x - hw, y - 10, x + hw, y + 10])) { const on = this.seenBy(18.05, 9.2); this.write(ctx, t, x, y, { lang, size, space, col: on ? '#ffffff' : C.grey, edge: on ? C.bank : C.light, w: 2.4 }); } }
    if (s >= 130) for (const f of this.hills()) { const p = f.pts[Math.floor((f.pts.length - 1) / 2)]; if (!this.seenBy(p[0], p[1]) || realmAt(p[0], p[1]) !== this.page) continue; const [x, y] = M.toScreen(p[0], p[1]), t = lang === 'hi' ? f.hi : f.en; if (x < 40 || y < 20 || x > w - 40 || y > h - 20) continue; ctx.font = `600 ${lang === 'hi' ? 14 : 13}px ${SERIF(lang)}`; const hw = ctx.measureText(t).width / 2 + 3; if (this.room([x - hw, y + 6, x + hw, y + 24])) this.write(ctx, t, x, y + 15, { lang, size: lang === 'hi' ? 14 : 13 }); }
  }

  // ---------------------------------------------------------------- the land's places: their pictures and names (map.js places them)
  places(M, w, h) {
    const s = M.view.s, L = this.land, out = []; if (s < (this.page ? 0 : 19)) return out;
    for (const t of L.spec.settlements) {
      if (!t.name || !this.shows(t)) continue; const big = BIG.has(t.kind); if (!big && s < 130) continue; if (s < LAND_S && t.kind !== 'capital') continue;
      const [x, y] = M.toScreen(t.x, t.y); if (x < -60 || y < -30 || x > w + 60 || y > h + 30) continue; if (this.circles(M).some((c) => Math.abs(c.x - x) < CIRCLE + 24 && y > c.y - CIRCLE - 16 && y < c.y + CIRCLE + 48)) continue; const found = L.explore.found.has(t.id) || this.seen(t.x, t.y); out.push({ t, x, y, big, r: big ? 13 : 10, travel: found && TRAVEL_KINDS.has(t.kind), found });
    }
    return out;
  }
  // a capital's own landmark, a village's huts, tents, a hermitage; a gold ring under what he has found and can ride to
  drawPlaceIcon(ctx, p, x, y) {
    const k = p.t.kind, kind = MAP_ART[p.t.id] ? p.t.id : p.big ? (k === 'hill_fort' ? 'fort' : 'town') : k === 'war_camp' || k === 'camp' ? 'camp' : MAP_ART[k] ? k : 'village', wide = p.big ? (k === 'capital' ? 36 : 28) : 22, foot = y + wide * 0.36;
    ctx.save(); ctx.beginPath(); ctx.ellipse(x, foot - 1, wide * 0.6, wide * 0.24, 0, 0, Math.PI * 2); ctx.fillStyle = p.travel ? 'rgba(217,160,43,0.55)' : 'rgba(251,241,216,0.6)'; ctx.fill(); if (p.travel) { ctx.strokeStyle = C.goldSide; ctx.lineWidth = 1.4; ctx.stroke(); }
    if (p.found === false) ctx.globalAlpha = 0.72; drawArt(ctx, kind, x, foot, wide, (typeof devicePixelRatio === 'number' && Math.min(3.5, devicePixelRatio)) || 1, 1); ctx.restore();
  }
  drawName(ctx, text, sub, x, y, size, big) { const hi = /[\u0900-\u097f]/.test(text); this.write(ctx, text, x, y, { lang: hi ? 'hi' : 'en', size: Math.max(hi ? 14 : 13, size), bold: big ? '700' : '600', w: big ? 4 : 3, space: big && !hi ? 0.6 : 0 }); }
  nameWidth(ctx, t, size, big) { const hi = /[\u0900-\u097f]/.test(t); ctx.font = `${big ? '700' : '600'} ${Math.max(hi ? 14 : 13, size)}px ${SERIF(hi ? 'hi' : 'en')}`; return ctx.measureText(t).width + (big && !hi ? t.length * 0.6 : 0); }
  nameOf(t, lang) { const hi = PLACE_HI[t.id]; return lang === 'hi' ? [hi || t.name, null] : [t.name, null]; }
  // the far lands' names and the big names of Bharata (zoomed out)
  drawBharataNames(ctx, M, lang, w, h) {
    const s = M.view.s; if (s >= 19 || this.page) return;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // names never over one another: each takes its box, one that would overlap a box taken already is left out
    // (in this order: the Kuru land's frame, the capitals, the lands and seas, the other towns)
    const taken = (M.uiBoxes || []).slice(), free = (x, y, bw, bh) => { const b = [x - bw / 2 - 3, y - bh / 2 - 2, x + bw / 2 + 3, y + bh / 2 + 2]; if (taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1])) return false; taken.push(b); return true; };
    const [x0, y0] = M.toScreen(0, 16), [x1, y1] = M.toScreen(16, 0);
    taken.push([x0 - 2, y0 - 34, x1 + 2, y1 + 2]);
    const far = FAR_PLACES.slice().sort((a, b) => (b.kind === 'capital') - (a.kind === 'capital'));
    const farName = (f, x, y) => { const sz = f.kind === 'capital' ? 13 : 11; ctx.font = `600 ${sz}px ${SERIF(lang)}`; const tw = ctx.measureText(lang === 'hi' ? f.hi : f.en).width; return free(x, y - 8, tw, sz * 2.4 + 4); };
    const shown = [];
    for (const f of far.filter((q) => q.kind === 'capital')) { const k = geoKm(f.lon, f.lat); const [x, y] = M.toScreen(k.x, k.y); if (x < -40 || y < -20 || x > w + 40 || y > h + 20) continue; if (farName(f, x, y)) shown.push([f, x, y]); }
    for (const n of LAND_NAMES) {
      const k = geoKm(n.lon, n.lat); const [x, y] = M.toScreen(k.x, k.y);
      const sz = Math.round(Math.max(11, Math.min(22, s * 4.5 * n.size)));
      ctx.font = `italic ${sz}px ${SERIF(lang)}`; const tw = ctx.measureText(lang === 'hi' ? n.hi : n.en).width;
      const c = Math.abs(Math.cos(n.rot)), sn = Math.abs(Math.sin(n.rot)), bw = tw * c + sz * 2 * sn, bh = tw * sn + sz * 2.2 * c;
      if (!free(x, y + sz * 0.5, bw, bh)) continue;
      ctx.save(); ctx.translate(x, y); ctx.rotate(n.rot);
      const sea = /SAGARA/.test(n.en); ctx.fillStyle = sea ? '#ffffff' : n.river ? C.bank : C.ink; ctx.strokeStyle = sea ? C.bank : C.light; ctx.lineWidth = 2.5; ctx.strokeText(lang === 'hi' ? n.hi : n.en, 0, 0); ctx.fillText(lang === 'hi' ? n.hi : n.en, 0, 0);
      ctx.restore();
    }
    for (const f of far.filter((q) => q.kind !== 'capital')) { const k = geoKm(f.lon, f.lat); const [x, y] = M.toScreen(k.x, k.y); if (x < -40 || y < -20 || x > w + 40 || y > h + 20) continue; if (farName(f, x, y)) shown.push([f, x, y]); }
    for (const [f, x, y] of shown) {
      ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(x, y, f.kind === 'capital' ? 4 : 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.gold; ctx.beginPath(); ctx.arc(x, y, f.kind === 'capital' ? 2 : 1.4, 0, Math.PI * 2); ctx.fill();
      this.drawName(ctx, lang === 'hi' ? f.hi : f.en, null, x, y - 13, f.kind === 'capital' ? 13 : 11, f.kind === 'capital');
    }
    // the Kuru land: its own bent border, its name over it
    { ctx.save(); this.kmSpace(ctx, M); ctx.strokeStyle = C.border; ctx.lineWidth = 2 / s; ctx.stroke(this.outline()); ctx.restore(); }
    this.drawName(ctx, lang === 'hi' ? lw(lang, 'heartland') : lw(lang, 'heartland').toUpperCase(), null, (x0 + x1) / 2, y0 - 12, 14, true);
  }
  outline() { if (this.ol) return this.ol; const P = (this.ol = new Path2D()), H = 16; for (let i = 0; i <= 4 * H * 4; i++) { const t = (i / 4) % H, k = Math.floor(i / 4 / H) % 4, p = bent(...[[t, 0], [H, t], [H - t, H], [0, H - t]][k]); if (i) P.lineTo(...p); else P.moveTo(...p); } P.closePath(); return P; }
  // a small map for the goal's card (goal_card.js): x is in metres from (mx, my), y down, drawn to `reach` m to each side
  drawRadar(ctx, mx, my, reach) {
    const m = ctx.getTransform(), k = Math.hypot(m.a, m.b) || 1, W = Math.round(reach * 2 * k), page = this.page; this.page = realmAt(mx / 1000, my / 1000);
    const V = { view: { x: mx / 1000, y: my / 1000, s: k * 1000 }, size: { w: W, h: W }, dpr: 1, toScreen: (x, y) => [W / 2 + (x * 1000 - mx) * k, W / 2 - (y * 1000 - my) * k], toKm: (px, py) => ({ x: (mx + (px - W / 2) / k) / 1000, y: (my - (py - W / 2) / k) / 1000 }) };
    ctx.save(); ctx.translate(-reach, -reach); ctx.scale(1 / k, 1 / k); try { this.drawBase(ctx, V, W, W); this.card = true; this.drawVectors(ctx, V, W, W); this.card = false; if (this.stats.want) this.drawVectors(ctx, V, W, W); } finally { this.card = false; ctx.restore(); this.page = page; }
  }
  // a travel place under a screen point (the map's click), or null
  hit(M, px, py) {
    const s = M.view.s; if (s < 19) return null; let best = null, bd = 24;
    for (const p of this.places(M, M.size.w, M.size.h)) { const d = Math.hypot(p.x - px, p.y - py); if (d < bd) { bd = d; best = p.t; } }
    return best;
  }
}
const RIVER_HI = { ganga: 'गंगा', yamuna: 'यमुना', sarasvati: 'सरस्वती', drishadvati: 'दृषद्वती', hiranvati: 'हिरण्वती', hindon: 'हिंडन', krishni: 'कृष्णी', ramganga: 'रामगंगा', banganga: 'बाणगंगा', charmanvati: 'चर्मण्वती', gomati: 'गोमती', shatadru: 'शतद्रु' };
