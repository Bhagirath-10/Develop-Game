// The pause map (doc 11 C7): a painted relief of the heartland seen from above (biome colours, rivers, roads; no
// writing on the land), the built tiles' own map pictures over it, land the story has not opened yet hatched, the
// player's arrow, the mission's blips and the places of the built tiles.  Zoom and pan with the mouse wheel and drag,
// the keys (arrows / WASD, + and -, C to centre), touch (drag, pinch) or a gamepad; a click or tap sets a way mark
// (shown on the mini-map too), a click on it takes it away.
import { BLIP_KINDS, drawBlip, drawRumourArea } from './radar_kinds.js';
import { gpsRoute, heatCircle, gpsPlanNow, gpsRouteOk } from './radar.js';
import { showsRoute, clueArea, drawClueArea } from './guidance.js';
import { tileMaps } from './mappaint.js';
import { mapLand } from './mapland.js';
import { lw, PLACE_HI } from '../land/words.js';
const BIOME = {
  riverine_farmland: '#9c9a62', city: '#a98d6b', dry_deciduous_forest: '#6f7840', sal_forest: '#506a3a', dry_grassland: '#b4a46a',
  siwalik_foothills: '#8b7c5e', terai_grassland: '#8f9f62', ravines: '#9d7b56', aravalli_scrub: '#a8885d', battlefield_plain: '#b49d6c',
  thar_margin: '#c6b07f', coast: '#b6a67b', sea_coast: '#6f9b98', rocky_hills_valley: '#8d7c63', northwest_upland: '#9c8b6b',
};
const BASE_PX = 64;            // px per km of the painted base picture (16 km -> 1024 px)
const MIN_S = 34, MAX_S = 6000; // px per km on screen: the whole heartland ... about 200 m
const MIN_S_LAND = 2.2;          // with the land (src/land): out to the whole of Bharata

// little icons of the blips (also used by the legend), drawn centred at 0,0
export function drawIcon(ctx, kind, s = 1, extra = {}) {
  ctx.save(); ctx.scale(s, s); ctx.lineJoin = 'round';
  const dark = '#1b140d';
  if (kind === 'you') {
    ctx.rotate(extra.rot || 0);
    ctx.fillStyle = '#ffd36e'; ctx.strokeStyle = dark; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(8, 9); ctx.lineTo(0, 4.5); ctx.lineTo(-8, 9); ctx.closePath(); ctx.stroke(); ctx.fill();
  } else if (kind === 'giver') {
    // in the colour and the shape of the hero whose mission it is (heroes.js): gold square, green circle, blue diamond
    const own = extra.color && extra.color[0] === '#';
    ctx.fillStyle = own ? extra.color : '#e3a72f'; ctx.strokeStyle = dark; ctx.lineWidth = 2.5; ctx.beginPath();
    if (extra.shape === 'circle') ctx.arc(0, 0, 11, 0, Math.PI * 2); else if (extra.shape === 'diamond') { ctx.moveTo(0, -13.5); ctx.lineTo(13.5, 0); ctx.lineTo(0, 13.5); ctx.lineTo(-13.5, 0); ctx.closePath(); } else ctx.rect(-10, -10, 20, 20);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = extra.color === '#ffffff' ? dark : '#fff8e6'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(extra.letter || 'A', 0, 1);
  } else if (kind === 'side') {
    // side work (doc 02 B4): a blue square with the giver's letter
    ctx.fillStyle = '#4f8fe0'; ctx.strokeStyle = dark; ctx.lineWidth = 2.5; ctx.fillRect(-8.5, -8.5, 17, 17); ctx.strokeRect(-8.5, -8.5, 17, 17);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(extra.letter || '?', 0, 1);
  } else if (kind === 'event' || kind === 'event_red') {
    // a chance meeting: blue = someone needs help, red = someone to stop (doc 02 B4.2)
    ctx.fillStyle = kind === 'event_red' ? '#e04a2f' : '#4fa3ff'; ctx.strokeStyle = dark; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.stroke(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', 0, 1);
  } else if (kind === 'objective') {
    ctx.fillStyle = '#ffd640'; ctx.strokeStyle = dark; ctx.lineWidth = 2.5; ctx.rotate(Math.PI / 4); ctx.fillRect(-7, -7, 14, 14); ctx.strokeRect(-7, -7, 14, 14);
  } else if (kind === 'person') {
    ctx.fillStyle = '#4fa3ff'; ctx.strokeStyle = dark; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, Math.PI * 2); ctx.stroke(); ctx.fill();
  } else if (kind === 'waypoint') {
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = dark; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, 10); ctx.bezierCurveTo(-3, 3, -8, -1, -8, -5); ctx.arc(0, -5, 8, Math.PI, 0); ctx.bezierCurveTo(8, -1, 3, 3, 0, 10); ctx.closePath(); ctx.stroke(); ctx.fill();
    ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, -5, 3, 0, Math.PI * 2); ctx.fill();
  } else if (BLIP_KINDS[kind] && !PLACE_KINDS.has(kind)) {
    drawBlip(ctx, kind, 0, 0, 0.8, extra);     // the radar's kinds (shops, foes, the watch, ...): src/ui/radar_kinds.js
  } else {
    // white place icons in a dark disc: tirtha = water pot, ferry = oar, landmark = banner, activity = target, story = flame, viewpoint = eye
    ctx.fillStyle = 'rgba(27,20,13,0.85)'; ctx.strokeStyle = '#f4ead6'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f4ead6'; ctx.strokeStyle = '#f4ead6'; ctx.lineWidth = 1.6;
    if (kind === 'tirtha') {
      ctx.beginPath(); ctx.ellipse(0, 2, 5, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-2.2, -6, 4.4, 4); ctx.fillRect(-3.5, -6.5, 7, 1.6);
    } else if (kind === 'ferry') {
      ctx.save(); ctx.rotate(-0.7); ctx.fillRect(-0.9, -7, 1.8, 10); ctx.beginPath(); ctx.ellipse(0, 4.5, 2.6, 3.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    } else if (kind === 'landmark') {
      ctx.fillRect(-4, -6, 1.6, 12); ctx.beginPath(); ctx.moveTo(-2.4, -6); ctx.lineTo(5, -3.5); ctx.lineTo(-2.4, -1); ctx.closePath(); ctx.fill();
    } else if (kind === 'activity') {
      ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'story_place') {
      ctx.beginPath(); ctx.moveTo(0, -6.5); ctx.bezierCurveTo(4.5, -2, 4.5, 5, 0, 5.5); ctx.bezierCurveTo(-4.5, 5, -4.5, -2, 0, -6.5); ctx.fill();
    } else if (kind === 'viewpoint') {
      ctx.beginPath(); ctx.ellipse(0, 0, 6, 3.4, 0, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 1.8, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'shop') {
      // a market (src/game/economy.js): a balance for weighing gold, in a gold ring
      ctx.strokeStyle = '#e3a72f'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#f4ead6'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, 5); ctx.moveTo(-3.5, 5.5); ctx.lineTo(3.5, 5.5); ctx.moveTo(-6, -4); ctx.lineTo(6, -4); ctx.stroke();
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 6, -4); ctx.lineTo(sx * 6 - 2.5, 1); ctx.lineTo(sx * 6 + 2.5, 1); ctx.closePath(); ctx.stroke(); }
    } else { ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
}
const PLACE_KINDS = new Set(['tirtha', 'ferry', 'landmark', 'activity', 'story_place', 'viewpoint']);
// the legend's swatch of the GPS line and of the watch's search area
export function routeCanvas(kind) {
  const c = document.createElement('canvas'); const d = Math.min(4, window.devicePixelRatio || 1); c.width = c.height = 26 * d;
  const x = c.getContext('2d'); x.scale(d, d);
  if (kind === 'route') { x.lineCap = 'round'; x.beginPath(); x.moveTo(4, 20); x.quadraticCurveTo(8, 6, 22, 6); x.strokeStyle = '#1b140d'; x.lineWidth = 6; x.stroke(); x.strokeStyle = '#f2c14e'; x.lineWidth = 3.5; x.stroke(); }
  else { x.fillStyle = 'rgba(214,48,36,0.35)'; x.strokeStyle = '#f39c1f'; x.lineWidth = 2; x.beginPath(); x.arc(13, 13, 9, 0, Math.PI * 2); x.fill(); x.stroke(); }
  c.className = 'ui-icon'; return c;
}
export function iconCanvas(kind, extra) {
  const c = document.createElement('canvas'); const d = Math.min(4, window.devicePixelRatio || 1); c.width = c.height = 26 * d;
  const x = c.getContext('2d'); x.translate(13 * d, 13 * d); drawIcon(x, kind, d, extra); c.className = 'ui-icon'; return c;
}

export class PauseMap {
  // opts: { data (ui_data.map), manifest, base, player() -> {x, y, yaw}, blips() -> [{kind, x, y, letter, label}], places() -> [...],
  //         chapter(), lang(), t(key), onWaypoint(km|null), waypoint() }
  constructor(host, opts) {
    this.o = opts; this.host = host;
    this.cv = document.createElement('canvas'); this.cv.className = 'map-canvas'; host.appendChild(this.cv);
    this.ctx = this.cv.getContext('2d');
    this.view = { x: 8.7, y: 9.3, s: 220 };
    this.labels = true; this.imgs = new Map(); this.pointers = new Map(); this.dirty = true;
    this.base = this.paintBase();
    // the land round the built tiles (src/ui/mapland.js): its painted relief, roads, towns, fog; Bharata zoomed out
    this.ml = mapLand();
    if (this.ml) { this.ml.onPainted = () => this.redraw(); this.ml.paint(); this.ml.pm = this; }
    // the built tiles: their painted maps (src/ui/mappaint.js; the radar paints them, the rest are finished now)
    const tm = tileMaps(); if (tm) tm.finish(1500);
    const cv = this.cv;
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now() }); this.moved = this.pointers.size > 1; });
    cv.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId); if (!p) return;
      if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()]; const d0 = Math.hypot(a.x - b.x, a.y - b.y);
        p.x = e.clientX; p.y = e.clientY; const d1 = Math.hypot(a.x - b.x, a.y - b.y);
        const r = cv.getBoundingClientRect();
        if (d0 > 0) this.zoomAt(d1 / d0, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
        this.moved = true; return;
      }
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > 6) this.moved = true;
      if (this.moved) this.pan(-dx, -dy);
    });
    const up = (e) => {
      const p = this.pointers.get(e.pointerId); if (!p) return; this.pointers.delete(e.pointerId);
      if (!this.moved && this.pointers.size === 0 && e.type === 'pointerup') { const r = cv.getBoundingClientRect(); this.click(e.clientX - r.left, e.clientY - r.top); }
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', (e) => { e.preventDefault(); const r = cv.getBoundingClientRect(); this.zoomAt(e.deltaY > 0 ? 1 / 1.2 : 1.2, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    this.ro = new ResizeObserver(() => this.redraw()); this.ro.observe(host);
    // the names in Hindi are drawn in the page's own Devanagari font (index.html): draw again once it is loaded
    if (opts.lang() === 'hi' && document.fonts && document.fonts.load) document.fonts.load('italic 14px "Tiro Devanagari Hindi"', 'हि').then(() => this.redraw(), () => {});
  }
  destroy() { this.ro.disconnect(); this.cv.remove(); this.closeCard(); if (this.ml && this.ml.pm === this) this.ml.pm = null; }
  centreOnPlayer() { const p = this.o.player(); if (p) { this.view.x = p.x; this.view.y = p.y; } this.draw(); }      // (drawn at once: the map is there the moment it opens)
  get size() { return { w: this.cv.clientWidth, h: this.cv.clientHeight }; }
  toScreen(x, y) { const { w, h } = this.size; return [w / 2 + (x - this.view.x) * this.view.s, h / 2 - (y - this.view.y) * this.view.s]; }
  toKm(px, py) { const { w, h } = this.size; return { x: this.view.x + (px - w / 2) / this.view.s, y: this.view.y - (py - h / 2) / this.view.s }; }
  pan(dx, dy) { this.view.x += dx / this.view.s; this.view.y -= dy / this.view.s; this.clamp(); this.redraw(); }
  zoomAt(f, px, py) {
    const before = this.toKm(px, py);
    this.view.s = Math.min(MAX_S, Math.max(this.ml ? MIN_S_LAND : MIN_S, this.view.s * f));
    const after = this.toKm(px, py); this.view.x += before.x - after.x; this.view.y += before.y - after.y;
    this.clamp(); this.redraw();
  }
  zoom(f) { const { w, h } = this.size; this.zoomAt(f, w / 2, h / 2); }
  clamp() {
    if (this.ml) { this.view.x = Math.min(90, Math.max(-34, this.view.x)); this.view.y = Math.min(40, Math.max(-93, this.view.y)); return; }
    const [W, H] = this.o.data.size_km; this.view.x = Math.min(16, Math.max(0, this.view.x)); this.view.y = Math.min(H, Math.max(0, this.view.y));
  }
  click(px, py) {
    if (this.cardEl) { this.closeCard(); return; }
    // a town or camp of the land: its card (ride there, mark it)
    const t = this.ml && this.ml.hit(this, px, py);
    if (t) { this.card(t, px, py); return; }
    const wp = this.o.waypoint();
    if (wp) { const [x, y] = this.toScreen(wp.x, wp.y); if (Math.hypot(x - px, y - py) < 18) { this.o.onWaypoint(null); this.redraw(); return; } }
    const km = this.toKm(px, py); this.o.onWaypoint(km); gpsPlanNow(); this.redraw();
  }
  key(code) {
    const step = 60;
    switch (code) {
      case 'ArrowLeft': case 'KeyA': this.pan(-step, 0); return true;
      case 'ArrowRight': case 'KeyD': this.pan(step, 0); return true;
      case 'ArrowUp': case 'KeyW': this.pan(0, -step); return true;
      case 'ArrowDown': case 'KeyS': this.pan(0, step); return true;
      case 'Equal': case 'NumpadAdd': case 'PageUp': this.zoom(1.4); return true;
      case 'Minus': case 'NumpadSubtract': case 'PageDown': this.zoom(1 / 1.4); return true;
      case 'KeyC': this.centreOnPlayer(); return true;
      case 'KeyL': this.labels = !this.labels; this.redraw(); return true;
      default: return false;
    }
  }
  pad(dx, dy, dz) { if (dx || dy) this.pan(dx * 14, dy * 14); if (dz) this.zoom(1 + dz * 0.06); }
  // a built town's name in Hindi (its tile has only the English one)
  townHi(name) { const t = this.ml && this.ml.land.spec.settlements.find((x) => x.name === name); return PLACE_HI[t ? t.id : String(name).toLowerCase().replace(/\W+/g, '_')] || name; }
  redraw() { if (this.raf) return; this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw(); }); }

  // a place's card: its name in both languages, what it is, a ride there (found places) and a mark
  card(t, px, py) {
    this.closeCard();
    const L = this.ml.land, lang = this.o.lang(), E = L.explore;
    const me = this.o.player(); const found = E.found.has(t.id) || E.seenAt(t.x, t.y);
    const travel = found && E.travelPlaces().some((q) => q.id === t.id);
    const [a, b] = this.ml.nameOf(t, lang);
    const el = document.createElement('div'); el.className = 'mp-card'; el.dataset.ui = 'map_card';
    const mins = travel && me ? E.rideMinutes(t, me) : 0;
    const why = !travel ? (found ? null : 'travel_far') : (() => { const c = E.canTravel(); if (!c.ok) return c.why; return me && E.travelPlaces().some((q) => Math.hypot(q.x - me.x, q.y - me.y) < q.size * 0.5 + 1.2) ? null : 'travel_from'; })();
    el.innerHTML = `<b>${esc(a)}</b>${b ? `<i>${esc(b)}</i>` : ''}<small>${esc(lw(lang, t.kind))}${travel ? ' · ' + esc(lw(lang, 'travel_mins', { m: mins })) : ''}</small>` +
      `<div class="mp-card-b">${travel ? `<button type="button" data-ui="map_ride" ${why ? 'disabled' : ''}>${esc(lw(lang, 'travel'))}</button>` : ''}<button type="button" data-ui="map_mark">${esc(this.o.t('waypoint') || 'Mark')}</button></div>` +
      (why ? `<small class="why">${esc(lw(lang, why))}</small>` : '');
    const r = this.host.getBoundingClientRect();
    el.style.left = Math.min(r.width - 190, Math.max(8, px + 14)) + 'px'; el.style.top = Math.min(r.height - 130, Math.max(8, py - 30)) + 'px';
    this.host.appendChild(el); this.cardEl = el; this.cardFor = t;
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    el.querySelector('[data-ui=map_mark]').addEventListener('click', (e) => { e.stopPropagation(); this.o.onWaypoint({ x: t.x, y: t.y }); gpsPlanNow(); this.closeCard(); this.redraw(); });
    const ride = el.querySelector('[data-ui=map_ride]');
    // (one tap took him across the land in the middle of looking at the map: the first asks, the second goes)
    if (ride && !why) ride.addEventListener('click', (e) => { e.stopPropagation(); if (!ride.dataset.sure) { ride.dataset.sure = '1'; ride.textContent = this.o.t('go_sure'); return; } this.closeCard(); if (this.o.resume) this.o.resume(); E.travel(t, me); });
  }
  closeCard() { if (this.cardEl) { this.cardEl.remove(); this.cardEl = null; this.cardFor = null; } }
  // the land's own legend items (ui.js adds them under the blips')
  landLegend(leg, make) {
    if (!this.ml) return;
    const lang = this.o.lang();
    const item = (draw, word) => { const b = make('div', 'mp-item', leg); b.dataset.ui = 'legend_land'; const c = document.createElement('canvas'); const d = Math.min(4, window.devicePixelRatio || 1); c.width = c.height = 26 * d; c.className = 'ui-icon'; const x = c.getContext('2d'); x.scale(d, d); draw(x); b.appendChild(c); make('span', '', b, esc(word)); };
    const icon = (kind, big, travel) => (x) => this.ml.drawPlaceIcon(x, { t: { kind }, big, travel }, 13, 13);
    item(icon('capital', true, true), lw(lang, 'capital') + ' · ' + lw(lang, 'fast'));
    item(icon('village', false, false), lw(lang, 'village'));
    item(icon('camp', false, true), lw(lang, 'camp'));
    item(icon('ashrama', false, true), lw(lang, 'ashrama'));
    item((x) => { x.lineCap = 'round'; x.strokeStyle = 'rgba(48,32,18,0.75)'; x.lineWidth = 7; x.beginPath(); x.moveTo(3, 18); x.lineTo(23, 8); x.stroke(); x.strokeStyle = '#f1dfae'; x.lineWidth = 4; x.stroke(); }, lw(lang, 'road'));
    item((x) => { x.lineCap = 'round'; x.strokeStyle = '#5d97ab'; x.lineWidth = 6; x.beginPath(); x.moveTo(3, 8); x.quadraticCurveTo(13, 20, 23, 12); x.stroke(); }, lw(lang, 'river'));
    item((x) => { x.fillStyle = '#f4ead6'; x.strokeStyle = '#1b140d'; x.lineWidth = 1.5; for (let k = -1; k <= 1; k++) { x.beginPath(); x.arc(13 + k * 5, 13, 2.6, 0, Math.PI * 2); x.fill(); x.stroke(); } }, lw(lang, 'ford'));
    item((x) => { x.fillStyle = 'rgba(38,30,20,0.66)'; x.fillRect(3, 3, 20, 20); x.strokeStyle = 'rgba(244,234,214,0.4)'; x.strokeRect(3.5, 3.5, 19, 19); }, lw(lang, 'unexplored'));
  }
  // the painted base, once: a colour per 1 km tile (by biome) softened, a little grain, rivers and roads
  paintBase() {
    const D = this.o.data; const [W, H] = [16, D.size_km[1]];
    const c = document.createElement('canvas'); c.width = W * BASE_PX; c.height = H * BASE_PX; const x = c.getContext('2d');
    x.fillStyle = '#a3936a'; x.fillRect(0, 0, c.width, c.height);
    const tiles = document.createElement('canvas'); tiles.width = W; tiles.height = H; const tx = tiles.getContext('2d');
    for (const [tx_, ty, biome] of D.tiles) { tx.fillStyle = BIOME[biome] || '#a3936a'; tx.fillRect(tx_, H - 1 - ty, 1, 1); }
    x.imageSmoothingEnabled = true; x.filter = 'blur(10px)'; x.drawImage(tiles, -0.5 * BASE_PX, -0.5 * BASE_PX, (W + 1) * BASE_PX, (H + 1) * BASE_PX); x.filter = 'none';
    x.drawImage(tiles, 0, 0, 0, 0);
    // grain: small light and dark dabs like a painted wash
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 9000; i++) { x.fillStyle = rnd() < 0.5 ? 'rgba(255,240,200,0.05)' : 'rgba(40,30,10,0.05)'; const r = 2 + rnd() * 7; x.beginPath(); x.arc(rnd() * c.width, rnd() * c.height, r, 0, Math.PI * 2); x.fill(); }
    const P = ([px, py]) => [px * BASE_PX, (H - py) * BASE_PX];
    const line = (pts) => { x.beginPath(); pts.forEach((p, i) => { const [a, b] = P(p); if (i === 0) x.moveTo(a, b); else { const [pa, pb] = P(pts[i - 1]); x.quadraticCurveTo(pa, pb, (pa + a) / 2, (pb + b) / 2); } }); const [la, lb] = P(pts[pts.length - 1]); x.lineTo(la, lb); };
    x.lineCap = 'round'; x.lineJoin = 'round';
    for (const r of D.roads) { line(r.points); x.strokeStyle = 'rgba(120,84,44,0.55)'; x.lineWidth = r.cls === 'kings_road' ? 3 : 2; x.setLineDash([7, 5]); x.stroke(); }
    x.setLineDash([]);
    for (const r of D.rivers) {
      const w = Math.max(2.5, ((r.width[0] + r.width[1]) / 2) / 1000 * BASE_PX);
      line(r.points); x.strokeStyle = 'rgba(40,70,70,0.35)'; x.lineWidth = w + 4; x.stroke();
      line(r.points); x.strokeStyle = '#5e958d'; x.lineWidth = w; x.stroke();
    }
    return c;
  }
  // the words beside the icons: the story's first, then the places, then work and the rest.  Each takes free room at its
  // icon (right, left, under, over it); one that finds none is left out and comes back when the map is zoomed in.
  // this.wordBoxes: where they stand (test_text.mjs)
  drawWords(ctx, words, marks, names) {
    const taken = names.slice(); this.wordBoxes = []; this.wordsOut = [];
    ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,14,8,0.85)';
    for (const o of words.sort((a, b) => a.rank - b.rank)) {
      const tw = ctx.measureText(o.text).width, hh = 8, gap = o.r + 3;
      const at = [[o.x + gap, o.y], [o.x - gap - tw, o.y], [o.x - tw / 2, o.y + o.r + 9], [o.x - tw / 2, o.y - o.r - 9]].find(([x, y]) => {
        const b = [x - 2, y - hh, x + tw + 2, y + hh];
        if (taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1])) return false;
        return !marks.some((m) => Math.hypot(m.x - Math.max(b[0], Math.min(b[2], m.x)), m.y - Math.max(b[1], Math.min(b[3], m.y))) < m.r - 1);
      });
      if (!at) { this.wordsOut.push(o.text); continue; }
      const b = [at[0] - 2, at[1] - hh, at[0] + tw + 2, at[1] + hh]; taken.push(b); this.wordBoxes.push({ text: o.text, box: b });
      ctx.fillStyle = o.ink; ctx.strokeText(o.text, at[0], at[1]); ctx.fillText(o.text, at[0], at[1]);
    }
  }
  draw() {
    const cv = this.cv, ctx = this.ctx, dpr = Math.min(3.5, window.devicePixelRatio || 1);          // (every point of the screen: at 2 the names and marks were stretched on a phone of 2.6; it is drawn when it is moved, not all the time)
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#2b2218'; ctx.fillRect(0, 0, w, h);
    const D = this.o.data, H = D.size_km[1], s = this.view.s;
    // base (the land's painted relief and Bharata round it, else the plan's biome colours)
    if (!(this.ml && this.ml.drawBase(ctx, this, w, h))) {
      const [bx, by] = this.toScreen(0, H);
      ctx.imageSmoothingEnabled = true; ctx.drawImage(this.base, bx, by, 16 * s, H * s);
    }
    // built tiles: their painted maps
    const tm = tileMaps();
    if (tm) for (const e of tm.w.tiles.values()) {
      const t = e.tile; const im = tm.get(t.id); if (!im) continue;
      const [x, y] = this.toScreen(t.x, t.y + 1); const z = s;
      if (x > w || y > h || x + z < 0 || y + z < 0) continue;
      ctx.drawImage(im, x, y, z, z);
    }
    // the land's rivers, roads, towns and fords, and the fog over what he has not seen
    if (this.ml) { this.ml.drawVectors(ctx, this, w, h); this.ml.drawFog(ctx, this); }
    // land the story has not opened yet: hatched, with "Not yet"
    const chapter = this.o.chapter(); const lang = this.o.lang();
    ctx.save();
    for (const r of D.regions) {
      if (r.map !== 'heartland' || (r.chapter || 1) <= chapter) continue;
      const [x0, y0] = this.toScreen(r.bbox[0], r.bbox[3]); const [x1, y1] = this.toScreen(r.bbox[2], r.bbox[1]);
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
      ctx.fillStyle = 'rgba(30,22,14,0.32)'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      ctx.strokeStyle = 'rgba(30,22,14,0.35)'; ctx.lineWidth = 1.2; ctx.beginPath();
      for (let k = x0 - (y1 - y0); k < x1; k += 9) { ctx.moveTo(k, y1); ctx.lineTo(k + (y1 - y0), y0); }
      ctx.stroke(); ctx.restore();
    }
    ctx.restore();
    // region borders, faint
    ctx.strokeStyle = 'rgba(60,40,20,0.25)'; ctx.lineWidth = 1; ctx.setLineDash([2, 4]);
    for (const r of D.regions) { if (r.map !== 'heartland') continue; const [x0, y0] = this.toScreen(r.bbox[0], r.bbox[3]); const [x1, y1] = this.toScreen(r.bbox[2], r.bbox[1]); ctx.strokeRect(x0, y0, x1 - x0, y1 - y0); }
    ctx.setLineDash([]);
    // names (the game's own text over the map, can be turned off)
    if (this.labels) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const serif = lang === 'hi' ? '"Tiro Devanagari Hindi", "Noto Serif Devanagari", FreeSerif, serif' : 'Georgia, "Noto Serif", "Times New Roman", serif';
      if (s < 420 && s >= (this.ml ? 60 : 24)) for (const r of D.regions) {
        if (r.map !== 'heartland') continue;
        const [cx, cy] = this.toScreen((r.bbox[0] + r.bbox[2]) / 2, (r.bbox[1] + r.bbox[3]) / 2);
        const open = (r.chapter || 1) <= chapter; const nm = (r.name[lang] || r.name.en);
        // (a region named after its town: the town's own name is there once it is drawn; no second "Hastinapura")
        if (this.ml && s >= 30 && this.ml.land.spec.settlements.some((t) => t.name && BIG_TOWN.has(t.kind) && t.region === r.id && (t.name === r.name.en || PLACE_HI[t.id] === r.name.hi))) continue;
        ctx.font = `italic ${Math.round(Math.min(17, Math.max(10, s * 0.11)))}px ${serif}`;
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(244,234,214,0.55)'; ctx.fillStyle = open ? '#3a2a16' : 'rgba(58,42,22,0.7)';
        ctx.strokeText(nm, cx, cy); ctx.fillText(nm, cx, cy);
        const other = lang === 'hi' ? r.name.en : r.name.hi;
        if (other && s >= 60) { ctx.font = `italic ${Math.round(Math.min(13, Math.max(9, s * 0.08)))}px "Tiro Devanagari Hindi", Georgia, serif`; ctx.strokeText(other, cx, cy - Math.max(13, s * 0.11)); ctx.fillText(other, cx, cy - Math.max(13, s * 0.11)); }
        if (!open) { ctx.font = `600 ${Math.round(Math.min(11, Math.max(8, s * 0.07)))}px system-ui, sans-serif`; ctx.fillStyle = 'rgba(58,42,22,0.75)'; ctx.fillText(this.o.t('not_yet').toUpperCase(), cx, cy + Math.max(11, s * 0.1)); }
      }
      if (s < 260 && s >= 24 && !this.ml) for (const r of D.rivers) {
        const p = r.points[Math.floor(r.points.length / 2)]; const [cx, cy] = this.toScreen(p[0], p[1]);
        ctx.font = `italic 11px ${serif}`; ctx.fillStyle = '#20504a'; ctx.strokeStyle = 'rgba(244,234,214,0.6)'; ctx.lineWidth = 3;
        const nm = r.name[lang] || r.name.en; ctx.strokeText(nm, cx + 14, cy); ctx.fillText(nm, cx + 14, cy);
      }
    }
    // the marks first placed, then drawn: two marks never sit on each other (one is moved a step aside, a thin line to
    // its true spot) and a town's name goes where no mark is (on a 640 px phone "HASTINAPURA" was cut by a "!")
    const marks = [];             // { x, y, r } on the screen, taken
    // the map's buttons (zoom, centre, names, legend) and its help line: no mark or name under them
    const cvr = cv.getBoundingClientRect();
    for (const el of this.host.querySelectorAll('.mp-tools button, .mp-help')) {
      const b = el.getBoundingClientRect(); if (!b.width) continue;
      const x0 = b.left - cvr.left, y0 = b.top - cvr.top;
      for (let yy = y0 + Math.min(b.width, b.height) / 2; yy < y0 + b.height; yy += Math.min(b.width, b.height)) for (let xx = x0 + Math.min(b.width, b.height) / 2; xx < x0 + b.width; xx += Math.min(b.width, b.height)) marks.push({ x: xx, y: yy, r: Math.min(b.width, b.height) / 2 + 4, ui: true });
    }
    const OFFS = [[0, 0], [20, 0], [-20, 0], [0, -20], [0, 20], [15, 15], [-15, 15], [15, -15], [-15, -15], [36, 0], [-36, 0], [0, -36], [0, 36]];
    const take = (x, y, r, fixed) => {
      if (!fixed) for (const [dx, dy] of OFFS) { const X = x + dx, Y = y + dy; if (marks.every((o) => Math.hypot(o.x - X, o.y - Y) >= o.r + r)) { marks.push({ x: X, y: Y, r }); return [X, Y]; } }
      marks.push({ x, y, r }); return [x, y];
    };
    const me = this.o.player(); const wp = this.o.waypoint();
    const meAt = me ? take(...this.toScreen(me.x, me.y), 13, true) : null;
    const wpAt = wp ? take(this.toScreen(wp.x, wp.y)[0], this.toScreen(wp.x, wp.y)[1] - 8, 12) : null;
    const blipsAt = [];
    for (const b of this.o.blips()) {
      const [x, y] = this.toScreen(b.x, b.y);
      if (b.kind === 'rumour' && b.area > 0) { blipsAt.push({ b, x, y, at: null }); continue; }
      blipsAt.push({ b, x, y, at: x < -20 || y < -20 || x > w + 20 || y > h + 20 ? [x, y] : take(x, y, 12) });
    }
    const placesAt = [];
    const words = [], names = [];      // the icons' words, drawn last (drawWords); the boxes of the towns' names
    for (const p of this.o.places()) {
      const [x, y] = this.toScreen(p.x, p.y); if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue;
      placesAt.push({ p, x, y, at: take(x, y, 11) });
    }
    const leader = (x, y, at) => { if (Math.hypot(at[0] - x, at[1] - y) < 2) return; ctx.strokeStyle = 'rgba(20,14,8,0.75)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(at[0], at[1]); ctx.stroke(); ctx.fillStyle = 'rgba(20,14,8,0.85)'; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill(); };
    // the icons of the land's towns take their room before the names (Hastinapura's sat in the middle of its own name)
    const tilePlaces = tm ? tm.places() : [], landAt = [];
    if (this.ml) for (const p of this.ml.places(this, w, h)) {
      // a town of the built tiles has its name there already: its icon goes under the name
      const onTile = tilePlaces.some((q) => Math.hypot(q.x - p.t.x, q.y - p.t.y) < 0.4);
      landAt.push({ p, onTile, at: take(p.x, p.y + (onTile ? 26 : 0), p.big ? 12 : 10) });
    }
    // the names of the towns and places of the built tiles (src/ui/mappaint.js), bold over the land
    if (this.labels && tm && s >= 150) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const shown = [];
      for (const p of tm.places()) {
        const big = p.kind === 'capital' || p.kind === 'town' || p.kind === 'city';
        if (p.kind === 'poi' || (!big && s < 700)) continue;      // (the places' own icons carry their names)
        const [x, y] = this.toScreen(p.x, p.y); if (x < -80 || y < -40 || x > w + 80 || y > h + 40) continue;
        if (shown.some(([a, b]) => Math.abs(a - x) < 110 && Math.abs(b - y) < 26)) continue;
        const size = big ? Math.round(Math.min(24, Math.max(14, s * 0.02))) : 13;
        ctx.font = lang === 'hi' ? `${big ? '700' : '600'} ${size + 1}px "Tiro Devanagari Hindi", "Noto Serif Devanagari", FreeSerif, serif` : `${big ? '700' : '600'} ${size}px Georgia, "Noto Serif", serif`;
        const nm = lang === 'hi' ? this.townHi(p.name) : big ? p.name.toUpperCase() : p.name;
        const hw = ctx.measureText(nm).width / 2 + 4, hh = size / 2 + 3;
        const y0 = y - (big ? 0 : 16);
        const hits = (X, Y) => marks.filter((o) => o.x + o.r > X - hw && o.x - o.r < X + hw && o.y + o.r > Y - hh && o.y - o.r < Y + hh).length;
        let bx = x, best = y0, bn = hits(x, y0);
        for (const [dx, dy] of [[0, -26], [0, 26], [0, -48], [0, 48], [hw, -14], [hw, 14], [-hw, -14], [-hw, 14], [0, -70], [0, 70], [hw + 18, 0], [-hw - 18, 0], [hw + 18, -26], [-hw - 18, -26], [hw + 18, 26], [-hw - 18, 26], [0, -92], [0, 92]]) { if (!bn) break; const n = hits(x + dx, y0 + dy); if (n < bn) { bn = n; bx = x + dx; best = y0 + dy; } }
        if (marks.some((o) => o.ui && o.x + o.r > bx - hw && o.x - o.r < bx + hw && o.y + o.r > best - hh && o.y - o.r < best + hh)) continue;     // (not under the map's buttons)
        shown.push([bx, best]); names.push([bx - hw, best - hh, bx + hw, best + hh]);
        ctx.lineWidth = big ? 4 : 3; ctx.strokeStyle = 'rgba(20,14,8,0.8)'; ctx.fillStyle = big ? '#fff3d6' : '#f4ead6';
        ctx.strokeText(nm, bx, best); ctx.fillText(nm, bx, best);
        for (let xx = bx - hw + hh; xx <= bx + hw - hh + 1; xx += hh) marks.push({ x: xx, y: best, r: hh });     // (the town's own icon came next and lay on it: "HAST_PURA")
      }
    }
    // the land's towns and camps: icons (gold: found, a ride there) and names in both languages; Bharata's names
    if (this.ml) {
      for (const { p, onTile, at } of landAt) {
        this.ml.drawPlaceIcon(ctx, p, at[0], at[1]);
        if (!this.labels || (!p.big && s < 700) || onTile) continue;
        const [a, b] = this.ml.nameOf(p.t, lang); const size = p.big ? Math.round(Math.min(20, Math.max(12, s * 0.018))) : 12;
        const hw = a.length * size * 0.36 + 6, low = size * (s >= 90 && b ? 1.5 : 0.7), [nx, ny] = nameSpot(at, Math.max(p.big ? 22 : 17, low + (p.big ? 13 : 11)), hw, size * 0.7, low, marks, names);
        if (marks.some((o) => o.ui && o.x + o.r > nx - hw && o.x - o.r < nx + hw && o.y + o.r > ny - size && o.y - o.r < ny + size * 1.8)) continue;     // (not under the map's buttons)
        this.ml.drawName(ctx, p.big ? a.toUpperCase() : a, s >= 90 ? b : null, nx, ny, size, p.big); names.push([nx - hw, ny - size * 0.7, nx + hw, ny + size * (s >= 90 && b ? 1.5 : 0.7)]);
      }
      if (this.labels) this.ml.drawBharataNames(ctx, this, lang, w, h);
    }
    // places of the built tiles
    for (const { p, x, y, at } of placesAt) {
      leader(x, y, at);
      ctx.save(); ctx.translate(at[0], at[1]); drawIcon(ctx, p.kind, 1); ctx.restore();
      if (this.labels && s > 600) words.push({ text: p.label, x: at[0], y: at[1], r: 11, rank: 1, ink: '#f4ead6' });
    }
    // the watch's search area and the GPS line (src/ui/radar.js)
    const hc = heatCircle();
    if (hc) {
      const [x, y] = this.toScreen(hc.x, hc.y); const on = Math.floor(performance.now() / 420) % 2 === 0;
      ctx.fillStyle = on ? 'rgba(214,48,36,0.28)' : 'rgba(243,156,31,0.28)'; ctx.strokeStyle = on ? '#d63024' : '#f39c1f'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, Math.max(6, hc.r * s), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    const rt = showsRoute() ? gpsRoute() : null;          // (Settings > Guide: the gold line in Path mode only)
    if (rt && rt.length >= 2) {
      ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath();
      rt.forEach((p, i) => { const [x, y] = this.toScreen(p.x, p.y); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.setLineDash(gpsRouteOk() ? [] : [12, 9]);         // no way found: dashed (doc 21 N2)
      ctx.strokeStyle = 'rgba(27,20,13,0.7)'; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 4; ctx.stroke();
      ctx.setLineDash([]);
    }
    // the mission's blips, the way mark, the player
    const me0 = this.o.player();
    for (const { b, x, y, at } of blipsAt) {
      // Clues mode (guidance.js): the objective and the story's givers as a rough circle, not a pin, until close
      const ca = clueArea(b.kind, b, me0);
      if (ca) { const [cx, cy] = this.toScreen(ca.x, ca.y); drawClueArea(ctx, cx, cy, Math.max(12, ca.r * s), 2.5); continue; }
      // a rumour: a rough circle of 150-250 m with its note, not a pin (doc 18 CU1); the place itself only once seen
      if (!at) { drawRumourArea(ctx, x, y, Math.max(14, (b.area / 1000) * s), b.note, (b.x * 1000) % 7, 13); continue; }
      leader(x, y, at);
      ctx.save(); ctx.translate(at[0], at[1]); drawIcon(ctx, b.kind, 1.15, b); ctx.restore();
      if (b.label && this.labels && s > 600) words.push({ text: b.label, x: at[0], y: at[1], r: 13, rank: /^(objective|giver|waypoint)$/.test(b.kind) ? 0 : 2, ink: '#cfe2ff' });
    }
    this.drawn = { names: names.slice(), icons: [...placesAt, ...landAt, ...blipsAt].map((q) => q.at).filter(Boolean) };          // (for test_cards.mjs)
    this.drawWords(ctx, words, marks, names);
    if (wpAt) { ctx.save(); ctx.translate(wpAt[0], wpAt[1]); drawIcon(ctx, 'waypoint', 1.3); ctx.restore(); }
    if (me) { ctx.save(); ctx.translate(meAt[0], meAt[1]); drawIcon(ctx, 'you', 1.35, { rot: Math.PI - me.yaw }); ctx.restore(); }
    // scale bar
    const m = s > 2000 ? 50 : s > 800 ? 100 : s > 300 ? 500 : s > 120 ? 1000 : s > 30 ? 2000 : s > 8 ? 10000 : 25000; const len = (m / 1000) * s;
    ctx.fillStyle = 'rgba(20,14,8,0.7)'; ctx.fillRect(12, h - 30, len + 16, 20);
    ctx.fillStyle = '#f4ead6'; ctx.fillRect(20, h - 18, len, 3); ctx.font = '11px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    const hi = this.o.lang() === 'hi'; ctx.fillText(m >= 1000 ? `${m / 1000} ${hi ? 'किमी' : 'km'}` : `${m} ${hi ? 'मी' : 'm'}`, 20, h - 21);
    // north
    ctx.fillStyle = 'rgba(20,14,8,0.7)'; ctx.beginPath(); ctx.arc(w - 26, 26, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f4ead6'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('N', w - 26, 27);
  }
}
// where the name of a town of the land stands: over its icon, or beside or under it where no other icon and no other name lies
// (an icon of a job or a camp next door lay on the name).  at: its icon; up: how far over it; hw: half its width; top, low: how far
// it reaches over and under its line.  Returns [x, y] of the name's middle.
export function nameSpot(at, up, hw, top, low, marks, names = []) {
  const [x, y] = at, side = hw + 14, hits = (X, Y) => marks.filter((o) => o.x + o.r > X - hw && o.x - o.r < X + hw && o.y + o.r > Y - top && o.y - o.r < Y + low).length + names.filter((b) => b[2] > X - hw && b[0] < X + hw && b[3] > Y - top && b[1] < Y + low).length;
  let best = null, bn = 1e9; for (const [dx, dy] of [[0, -up], [0, top + 14], [side, 0], [-side, 0], [0, -up - 18], [side, -18], [-side, -18], [side, 18], [-side, 18], [0, top + 32]]) { const n = hits(x + dx, y + dy); if (n < bn) { bn = n; best = [x + dx, y + dy]; } if (!n) break; }
  return best;
}
const BIG_TOWN = new Set(['capital', 'city', 'town']);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
