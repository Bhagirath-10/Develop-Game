// The land on the pause map and the radar (src/ui/map.js, radar.js): the same land the hero walks on (src/land),
// painted from the same numbers: a relief picture of the heartland and of the land round it (made once in the land
// worker), Bharata round them when the map is zoomed right out (src/ui/bharata.js), the rivers at their true width,
// the roads like a road map (the king's roads wide with a dark edge, the tracks thinner, the pilgrims' paths dotted),
// the walls and houses of the towns when close, fords and ferries, the names of the regions and places in English
// and Hindi, the fog over the land not seen yet, and the found towns and camps one can ride to.
import { geoKm, COAST, LANKA, HIMAVAT, HILLS, DESERT, RIVERS } from './bharata.js';
import { lw, PLACE_HI, FAR_PLACES, LAND_NAMES } from '../land/words.js';
import { FOG_CELL, FOG_NX, FOG_NY, TRAVEL_KINDS } from '../land/explore.js';
import { DOMAIN } from '../land/spec.js';

let current = null;
export function setMapLand(land) { current = land ? new MapLand(land) : null; return current; }
export function mapLand() { return current; }

const HEART_BOX = [-1, -1, 17, 17];
const SERIF = (lang) => (lang === 'hi' ? '"Tiro Devanagari Hindi", "Noto Serif Devanagari", FreeSerif, serif' : 'Georgia, "Noto Serif", "Times New Roman", serif');
const BIG = new Set(['capital', 'city', 'town', 'hill_fort']);

export class MapLand {
  constructor(land) { this.land = land; this.pics = null; this.painting = null; this.fogN = -1; this.fog = null; this.geoCache = null; }
  // the relief pictures (once; a few seconds in the worker, in the background)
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
      return this.pics;
    })().catch(() => { this.painting = null; return null; });
    return this.painting;
  }
  // the fog of the map: a small picture (a pixel a cell), dark where not seen, blurred when drawn
  fogPic() {
    const E = this.land.explore;
    if (this.fog && this.fogN === E.rev) return this.fog;
    this.fogN = E.rev;
    const cv = this.fog || document.createElement('canvas'); cv.width = FOG_NX; cv.height = FOG_NY;
    const x = cv.getContext('2d'), img = x.createImageData(FOG_NX, FOG_NY), d = img.data;
    for (let j = 0; j < FOG_NY; j++) for (let i = 0; i < FOG_NX; i++) {
      const k = ((FOG_NY - 1 - j) * FOG_NX + i) * 4, seen = E.seen[j * FOG_NX + i];
      // (thinning out over the drawn land's last 8 km, as its painting does: no hard square on the Bharata map)
      const e = Math.min(i, j, FOG_NX - 1 - i, FOG_NY - 1 - j) / (FOG_NX / 8), edge = Math.min(1, e * e * (3 - 2 * Math.min(1, e)));
      d[k] = 46; d[k + 1] = 40; d[k + 2] = 30; d[k + 3] = seen ? 0 : Math.round(150 * edge);
    }
    x.putImageData(img, 0, 0); this.fog = cv;
    return cv;
  }
  seen(x, y) { return this.land.explore.seenAt(x, y); }

  // ---------------------------------------------------------------- drawing (M: the PauseMap: toScreen, view, size)
  drawBase(ctx, M, w, h) {
    const s = M.view.s;
    // Bharata: the sea, the land, the mountains, the desert, the rivers (strongest zoomed out)
    ctx.fillStyle = '#4f7f90'; ctx.fillRect(0, 0, w, h);
    // (the colours of the painted land, so the two meet without a seam)
    this.poly(ctx, M, COAST, '#a89a6c'); this.poly(ctx, M, LANKA, '#a89a6c');
    this.poly(ctx, M, DESERT, 'rgba(190,164,118,0.9)');
    this.poly(ctx, M, HIMAVAT, '#8b8574');
    if (s < 60) {
      // snow along the high band, hill lines, rivers
      ctx.save(); ctx.strokeStyle = 'rgba(250,250,255,0.75)'; ctx.lineWidth = Math.max(2, s * 0.9); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      this.line(ctx, M, HIMAVAT.slice(0, 12).map(([a, b]) => [a + 0.3, b + 0.7])); ctx.stroke(); ctx.restore();
      ctx.strokeStyle = 'rgba(110,88,60,0.55)'; ctx.lineWidth = Math.max(2, s * 0.5); ctx.setLineDash([4, 3]);
      for (const H of HILLS) { this.line(ctx, M, H); ctx.stroke(); }
      ctx.setLineDash([]);
      ctx.strokeStyle = '#5a93a6'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const r of RIVERS) { ctx.lineWidth = Math.max(1.2, r.w * s * 0.25); this.line(ctx, M, r.pts); ctx.stroke(); }
    }
    // the drawn land and the heartland, painted
    const P = this.paint() && this.pics;
    if (P && P.outer) this.img(ctx, M, P.outer);
    if (P && P.heart) this.img(ctx, M, P.heart);
    else if (!P) return false;            // still painting: the caller draws its old base
    return true;
  }
  img(ctx, M, p) {
    const [x0, y0] = M.toScreen(p.box[0], p.box[3]), [x1, y1] = M.toScreen(p.box[2], p.box[1]);
    ctx.imageSmoothingEnabled = true; ctx.drawImage(p.cv, x0, y0, x1 - x0, y1 - y0);
  }
  poly(ctx, M, pts, fill) { ctx.beginPath(); pts.forEach(([lon, lat], i) => { const k = geoKm(lon, lat); const [x, y] = M.toScreen(k.x, k.y); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
  line(ctx, M, pts) { ctx.beginPath(); pts.forEach(([lon, lat], i) => { const k = geoKm(lon, lat); const [x, y] = M.toScreen(k.x, k.y); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); }
  kmLine(ctx, M, pts) { ctx.beginPath(); pts.forEach((p, i) => { const [x, y] = M.toScreen(p[0], p[1]); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); }

  // rivers at their width, roads by class, towns' walls and houses, fords and ferries
  drawVectors(ctx, M, w, h) {
    const s = M.view.s, L = this.land, mpp = 1000 / s;           // metres a pixel
    const inView = (b, m = 0) => { const [x0, y0] = M.toScreen(b[0], b[3]), [x1, y1] = M.toScreen(b[2], b[1]); return x1 > -m && y1 > -m && x0 < w + m && y0 < h + m; };
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // rivers: a dark bank line under the water colour
    if (s >= 20) for (const r of L.spec.rivers) {
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < r.pts.length - 1; i++) {
          const a = r.pts[i], b = r.pts[i + 1];
          if (!inView([Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])], 40)) continue;
          const wpx = Math.max(1.3, ((a[2] + b[2]) / 2) / mpp);
          ctx.beginPath(); const [ax, ay] = M.toScreen(a[0], a[1]), [bx, by] = M.toScreen(b[0], b[1]); ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
          ctx.strokeStyle = pass ? '#5d97ab' : 'rgba(40,62,60,0.55)'; ctx.lineWidth = pass ? wpx : wpx + 2.5; ctx.stroke();
        }
      }
    }
    // roads (in the fog: only the king's roads)
    if (s >= 25) {
      const order = ['track', 'pilgrim_path', 'village_track', 'kings_road'];
      for (const cls of order) {
        if ((cls === 'track' && s < 300) || (cls === 'pilgrim_path' && s < 140) || (cls === 'village_track' && s < 90)) continue;
        const roads = L.spec.roads.filter((r) => r.cls === cls);
        const real = { kings_road: 7.2, village_track: 3.8, pilgrim_path: 2, track: 3.2 }[cls];
        const wpx = Math.max(cls === 'kings_road' ? 2.6 : 1.4, real / mpp);
        for (const pass of [0, 1]) {
          ctx.setLineDash(cls === 'pilgrim_path' && pass ? [4, 4] : []);
          for (const r of roads) {
            const seenAny = cls === 'kings_road' || r.pts.some((p) => this.seen(p[0], p[1]));
            if (!seenAny) continue;
            this.kmLine(ctx, M, r.pts);
            if (pass === 0) { ctx.strokeStyle = 'rgba(48,32,18,0.75)'; ctx.lineWidth = wpx + (cls === 'kings_road' ? 2.6 : 1.6); }
            else { ctx.strokeStyle = cls === 'kings_road' ? '#f1dfae' : cls === 'pilgrim_path' ? '#f4ead6' : '#e2cd9c'; ctx.lineWidth = wpx; }
            ctx.stroke();
          }
        }
      }
      ctx.setLineDash([]);
    }
    // towns: the wall's square and its gates; the houses when close
    if (s >= 160) for (const t of L.spec.settlements) {
      if (L.world.tileAt(t.x, t.y) || !this.seen(t.x, t.y) && !BIG.has(t.kind) || !L.explore.onMap(t)) continue;
      const R = t.size * 0.6; if (!inView([t.x - R, t.y - R, t.x + R, t.y + R], 20)) continue;
      if (s >= 900) {
        const lay = L.towns.lay(t);
        ctx.fillStyle = '#a5683f'; ctx.strokeStyle = 'rgba(40,26,14,0.65)'; ctx.lineWidth = 1;
        for (const it of lay.items) {
          if (it.k === 'post' || it.k === 'banner') continue;
          const c = Math.cos(it.rot), sn = Math.sin(it.rot), hw = it.w / 2000, hd = it.d / 2000, cx = t.x + it.x / 1000, cy = t.y + it.y / 1000;
          ctx.beginPath();
          for (const [u, v] of [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]) { const [px, py] = M.toScreen(cx + u * c - v * sn, cy + u * sn + v * c); ctx.lineTo(px, py); }
          ctx.closePath();
          ctx.fillStyle = it.k === 'wall' || it.k === 'tower' ? '#7d5f45' : it.k === 'thatch' || it.k === 'round' || it.k === 'leaf' ? '#b4925a' : it.k === 'tall' ? '#b0603f' : it.k === 'tent' || it.k === 'tentR' ? '#e8dcc0' : '#c9a882';
          ctx.fill(); ctx.stroke();
        }
      } else if (t.walled) {
        const S = t.wallS; const [x0, y0] = M.toScreen(t.x - S, t.y + S), [x1, y1] = M.toScreen(t.x + S, t.y - S);
        ctx.fillStyle = 'rgba(176,120,80,0.35)'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
        ctx.strokeStyle = '#6b4a30'; ctx.lineWidth = Math.max(2, 8 / mpp); ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
      }
    }
    // fords and ferries (near)
    if (s >= 250) {
      for (const f of L.spec.fords) { if (!this.seen(f.x, f.y)) continue; const [x, y] = M.toScreen(f.x, f.y); if (x < -10 || y < -10 || x > w + 10 || y > h + 10) continue; ctx.fillStyle = '#f4ead6'; ctx.strokeStyle = '#1b140d'; ctx.lineWidth = 1.5; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.arc(x + k * 4, y, 2.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); } }
    }
  }
  // the fog over the drawn land not seen yet
  drawFog(ctx, M) {
    const f = this.fogPic(); const D = DOMAIN;
    const [x0, y0] = M.toScreen(D.x0, D.y1), [x1, y1] = M.toScreen(D.x1, D.y0);
    // (none over all Bharata; it comes in as one zooms to the Kuru land)
    const k = Math.min(1, Math.max(0, (M.view.s - 12) / 30)); if (k <= 0) return;
    ctx.save(); ctx.globalAlpha = k; ctx.imageSmoothingEnabled = true; ctx.filter = M.view.s > 400 ? 'blur(6px)' : 'none'; ctx.drawImage(f, x0, y0, x1 - x0, y1 - y0); ctx.restore();
  }
  // the land's places: icons (the found ones one can ride to in gold), names in the map's language with the other below
  places(M, w, h) {
    const s = M.view.s, L = this.land, out = [];
    if (s < 60) return out;
    for (const t of L.spec.settlements) {
      if (!t.name || !L.explore.onMap(t)) continue;
      const big = BIG.has(t.kind);
      if (!big && s < 420) continue;
      if (!big && !this.seen(t.x, t.y)) continue;
      const [x, y] = M.toScreen(t.x, t.y); if (x < -60 || y < -30 || x > w + 60 || y > h + 30) continue;
      const found = L.explore.found.has(t.id) || this.seen(t.x, t.y);
      out.push({ t, x, y, big, travel: found && TRAVEL_KINDS.has(t.kind) });
    }
    return out;
  }
  drawPlaceIcon(ctx, p, x, y) {
    const k = p.t.kind, gold = p.travel;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(27,20,13,0.88)'; ctx.strokeStyle = gold ? '#e3a72f' : '#f4ead6'; ctx.lineWidth = gold ? 2.2 : 1.4;
    const r = p.big ? 11 : 8.5; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f4ead6'; ctx.strokeStyle = '#f4ead6'; ctx.lineWidth = 1.4;
    if (p.big) { ctx.fillRect(-6, -2, 12, 7); for (const dx of [-6, -1.5, 3]) ctx.fillRect(dx, -6, 3, 4); ctx.fillStyle = '#1b140d'; ctx.fillRect(-1.5, 1.5, 3, 3.5); }
    else if (k === 'camp' || k === 'war_camp') { ctx.beginPath(); ctx.moveTo(-6, 4); ctx.lineTo(0, -5); ctx.lineTo(6, 4); ctx.closePath(); ctx.fill(); }
    else if (k === 'herders_camp') { ctx.beginPath(); ctx.arc(0, 1, 4.5, Math.PI, 0); ctx.fill(); ctx.fillRect(-6, 1, 12, 2); }
    else if (k === 'ashrama') { ctx.beginPath(); ctx.moveTo(0, -6); ctx.quadraticCurveTo(6, 0, 0, 6); ctx.quadraticCurveTo(-6, 0, 0, -6); ctx.fill(); }
    else if (k === 'fort') { ctx.fillRect(-5, -4, 10, 8); }
    else { ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(0, -5); ctx.lineTo(5, 0); ctx.closePath(); ctx.fill(); ctx.fillRect(-4, 0, 8, 4.5); }
    ctx.restore();
  }
  drawName(ctx, text, sub, x, y, size, big) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `${big ? '700' : '600'} ${size}px Georgia, "Noto Serif", "Tiro Devanagari Hindi", serif`;
    ctx.lineWidth = big ? 4 : 3; ctx.strokeStyle = 'rgba(20,14,8,0.82)'; ctx.fillStyle = big ? '#fff3d6' : '#f4ead6';
    ctx.strokeText(text, x, y); ctx.fillText(text, x, y);
    if (sub) { ctx.font = `600 ${Math.round(size * 0.72)}px "Tiro Devanagari Hindi", "Noto Serif Devanagari", Georgia, serif`; ctx.lineWidth = 3; ctx.strokeText(sub, x, y + size * 0.95); ctx.fillStyle = '#e9d7b0'; ctx.fillText(sub, x, y + size * 0.95); }
  }
  nameOf(t, lang) { const hi = PLACE_HI[t.id]; return lang === 'hi' ? [hi || t.name, t.name] : [t.name, hi || null]; }
  // the far lands' names and the big names of Bharata (zoomed out)
  drawBharataNames(ctx, M, lang, w, h) {
    const s = M.view.s; if (s >= 60) return;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // names never over one another: each takes its box, one that would overlap a box taken already is left out
    // (in this order: the Kuru land's frame, the capitals, the lands and seas, the other towns)
    const taken = [], free = (x, y, bw, bh) => { const b = [x - bw / 2 - 3, y - bh / 2 - 2, x + bw / 2 + 3, y + bh / 2 + 2]; if (taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1])) return false; taken.push(b); return true; };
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
      ctx.fillStyle = n.river ? 'rgba(24,62,74,0.85)' : 'rgba(58,40,22,0.75)'; ctx.fillText(lang === 'hi' ? n.hi : n.en, 0, 0);
      ctx.font = `italic ${Math.round(Math.max(9, Math.min(15, s * 3 * n.size)))}px ${SERIF('hi')}`; ctx.fillText(lang === 'hi' ? n.en : n.hi, 0, Math.max(12, s * 4));
      ctx.restore();
    }
    for (const f of far.filter((q) => q.kind !== 'capital')) { const k = geoKm(f.lon, f.lat); const [x, y] = M.toScreen(k.x, k.y); if (x < -40 || y < -20 || x > w + 40 || y > h + 20) continue; if (farName(f, x, y)) shown.push([f, x, y]); }
    for (const [f, x, y] of shown) {
      ctx.fillStyle = '#1b140d'; ctx.beginPath(); ctx.arc(x, y, f.kind === 'capital' ? 4 : 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f4ead6'; ctx.beginPath(); ctx.arc(x, y, f.kind === 'capital' ? 2 : 1.4, 0, Math.PI * 2); ctx.fill();
      this.drawName(ctx, lang === 'hi' ? f.hi : f.en, lang === 'hi' ? f.en : f.hi, x, y - 13, f.kind === 'capital' ? 13 : 11, f.kind === 'capital');
    }
    // the heartland's frame
    ctx.strokeStyle = 'rgba(227,167,47,0.95)'; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    this.drawName(ctx, lw(lang, 'heartland').toUpperCase(), lang === 'hi' ? 'KURU LAND' : 'कुरु देश', (x0 + x1) / 2, y0 - 16, 13, true);
  }
  // the radar: the land's pictures under the built tiles' (the radar's frame: metres, turned already)
  drawRadar(ctx, mx, my, reach) {
    const P = this.pics || (this.paint(), null); if (!P) return;
    for (const p of [P.outer, P.heart]) {
      if (!p) continue;
      const x = p.box[0] * 1000 - mx, y = -(p.box[3] * 1000 - my), W = (p.box[2] - p.box[0]) * 1000, H = (p.box[3] - p.box[1]) * 1000;
      if (x > reach || y > reach || x + W < -reach || y + H < -reach) continue;
      ctx.drawImage(p.cv, x, y, W, H);
    }
    // the roads near (the radar shows them like the map)
    const L = this.land; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const pass of [0, 1]) for (const r of L.spec.roads) {
      const b = r.pts; let near = false;
      for (const p of b) if (Math.abs(p[0] * 1000 - mx) < reach * 1.6 && Math.abs(p[1] * 1000 - my) < reach * 1.6) { near = true; break; }
      if (!near) continue;
      ctx.beginPath(); b.forEach((p, i) => { const X = p[0] * 1000 - mx, Y = -(p[1] * 1000 - my); if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
      const wd = r.cls === 'kings_road' ? 9 : r.cls === 'track' ? 4 : 5;
      ctx.strokeStyle = pass ? '#efe2c2' : 'rgba(48,32,18,0.6)'; ctx.lineWidth = pass ? wd : wd + 4; ctx.stroke();
    }
  }
  // a travel place under a screen point (the map's click), or null
  hit(M, px, py) {
    const s = M.view.s; if (s < 30) return null;
    let best = null, bd = 20;
    for (const t of this.land.spec.settlements) {
      if (!t.name || (!BIG.has(t.kind) && s < 420) || !this.land.explore.onMap(t)) continue;
      const [x, y] = M.toScreen(t.x, t.y); const d = Math.hypot(x - px, y - py);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }
}
