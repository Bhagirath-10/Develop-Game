// The pause map (doc 11 C7; docs/design/27-better-map.md, 9.2 and 9.3): the painted land (mapland.js) over the whole screen, and on it the signs: the
// hero, the goal, his mark and the next story, always free and on top; all other signs, grouped where they would lie on each other (map_signs.js); names
// of towns, streets and houses (map_places.js); the gold way; a card for what he tapped.  Zoom and pan with the mouse wheel and drag, the keys (arrows /
// WASD, + and -, C to centre), touch (drag, pinch) or a gamepad.  A tap on the open ground sets a mark (shown on the round map too).
import { kindLabel, drawRumourArea, BLIP_KINDS } from './radar_kinds.js';
import { gpsRoute, heatCircle, gpsPlanNow, gpsRouteOk, gpsBusy } from './radar.js';
import { showsRoute, clueArea, drawClueArea } from './guidance.js';
import { mapLand, realmAt, LAND_S, TOWN_S } from './mapland.js';
import { access } from './access.js';
import { drawMapSign, signCanvas, groupSigns, dress, showOf, TONE } from './map_signs.js';
import { NEAR, STREETS, QUARTERS, gatesOf } from './map_places.js';
import { mw, farText } from './map_words.js';
import { lw } from '../land/words.js';
const BIOME = {
  riverine_farmland: '#9c9a62', city: '#a98d6b', dry_deciduous_forest: '#6f7840', sal_forest: '#506a3a', dry_grassland: '#b4a46a',
  siwalik_foothills: '#8b7c5e', terai_grassland: '#8f9f62', ravines: '#9d7b56', aravalli_scrub: '#a8885d', battlefield_plain: '#b49d6c',
  thar_margin: '#c6b07f', coast: '#b6a67b', sea_coast: '#6f9b98', rocky_hills_valley: '#8d7c63', northwest_upland: '#9c8b6b',
};
const BASE_PX = 64;            // px per km of the painted base picture (16 km -> 1024 px)
const MIN_S = 34, MAX_S = 6000; // px per km on screen: the whole heartland ... about 200 m

// the hero's arrow, the mark, and a market's balance (economy.js), drawn centred at 0,0
export function drawIcon(ctx, kind, s = 1, extra = {}) {
  ctx.save(); ctx.scale(s, s); ctx.lineJoin = 'round';
  const dark = '#1b140d';
  if (kind === 'you') {
    ctx.rotate(extra.rot || 0); const P = () => { ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(8, 9); ctx.lineTo(0, 4.5); ctx.lineTo(-8, 9); ctx.closePath(); };
    P(); ctx.strokeStyle = '#fff8e6'; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = dark; ctx.lineWidth = 2.6; ctx.stroke(); ctx.fillStyle = '#ffd36e'; ctx.fill();
  } else if (kind === 'waypoint') {
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = dark; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, 10); ctx.bezierCurveTo(-3, 3, -8, -1, -8, -5); ctx.arc(0, -5, 8, Math.PI, 0); ctx.bezierCurveTo(8, -1, 3, 3, 0, 10); ctx.closePath(); ctx.stroke(); ctx.fill();
    ctx.fillStyle = '#c93a22'; ctx.beginPath(); ctx.arc(0, -5, 3.4, 0, Math.PI * 2); ctx.fill();
  } else {
    // a market (src/game/economy.js): a balance for weighing gold, in a gold ring
    ctx.fillStyle = 'rgba(27,20,13,0.85)'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#e3a72f'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.strokeStyle = '#f4ead6'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, 5); ctx.moveTo(-3.5, 5.5); ctx.lineTo(3.5, 5.5); ctx.moveTo(-6, -4); ctx.lineTo(6, -4); ctx.stroke();
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 6, -4); ctx.lineTo(sx * 6 - 2.5, 1); ctx.lineTo(sx * 6 + 2.5, 1); ctx.closePath(); ctx.stroke(); }
  }
  ctx.restore();
}
export function iconCanvas(kind, px = 30) {
  const c = document.createElement('canvas'), d = Math.min(4, window.devicePixelRatio || 1); c.width = c.height = Math.round(px * d); c.className = 'ui-icon'; c.style.width = c.style.height = px + 'px';
  const x = c.getContext('2d'); x.scale(d, d); x.translate(px / 2, px / 2 + (kind === 'waypoint' ? 1 : 0)); drawIcon(x, kind, px / 30); return c;
}
// the legend's swatch of the GPS line and of the watch's search area
export function routeCanvas(kind) {
  const c = document.createElement('canvas'); const d = Math.min(4, window.devicePixelRatio || 1); c.width = c.height = 26 * d;
  const x = c.getContext('2d'); x.scale(d, d);
  if (kind === 'route') { x.lineCap = 'round'; x.beginPath(); x.moveTo(4, 20); x.quadraticCurveTo(8, 6, 22, 6); x.strokeStyle = '#1b140d'; x.lineWidth = 6; x.stroke(); x.strokeStyle = '#f2c14e'; x.lineWidth = 3.5; x.stroke(); }
  else { x.fillStyle = 'rgba(214,48,36,0.35)'; x.strokeStyle = '#f39c1f'; x.lineWidth = 2; x.beginPath(); x.arc(13, 13, 9, 0, Math.PI * 2); x.fill(); x.stroke(); }
  c.className = 'ui-icon'; return c;
}

const R_ME = 16, R_GOAL = 18, R_SIGN = 13.5, GAP = 34;          // px: the free ring of the hero, of the goal, a sign, between the middles of two signs
const FIX = new Set(['objective', 'area']);

export class PauseMap {
  // (Settings > Guide: the gold line in Path mode only)
  wayLine() { return showsRoute() ? gpsRoute() : null; }
  // opts: { data (ui_data.map), manifest, base, player() -> {x, y, yaw}, blips() -> [{kind, x, y, label, id, job, missionId, location}], places() -> [...],
  //         chapter(), lang(), t(key), onWaypoint(km|null), waypoint(), resume(), location(id) -> km, locName(id) -> {en, hi}, missionName(id), goal() -> {text, name, x, y},
  //         nextId() -> the blip id of the next story, changed(pm) after each picture }
  constructor(host, opts) {
    this.o = opts; this.host = host;
    this.cv = document.createElement('canvas'); this.cv.className = 'map-canvas'; host.appendChild(this.cv);
    this.ctx = this.cv.getContext('2d');
    this.view = { x: 8.7, y: 9.3, s: 220 };
    this.labels = true; this.show = { story: true, work: true, shops: true, finds: true, travel: true }; this.pointers = new Map();
    // the land round the built tiles (src/ui/mapland.js): its painted relief, roads, towns, fog; Bharata zoomed out
    this.ml = mapLand();
    if (this.ml) { this.ml.onPainted = () => this.redraw(); this.ml.paint(); this.ml.pm = this; }
    const cv = this.cv;
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); this.gl = null; this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now() }); this.moved = this.pointers.size > 1; });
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
      if (Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > (e.pointerType === 'touch' ? 9 : 6)) this.moved = true;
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
    this.plan();
  }
  destroy() { this.gone = true; clearTimeout(this.planT); this.ro.disconnect(); this.cv.remove(); this.closeCard(); if (this.ml && this.ml.pm === this) this.ml.pm = null; }
  // the gold way is looked for at once, and a little at a time while the map is open: the game stands still, and with it the search of the round map.  (A
  // line that was made elsewhere ran from the hero straight through the houses to its old bend.)
  plan(ms = 40) {
    clearTimeout(this.planT); if (this.gone) return; gpsPlanNow(ms); this.redraw();
    if (gpsBusy()) this.planT = setTimeout(() => this.plan(12), 20);
  }
  centreOnPlayer() { const p = this.o.player(); if (p) { this.gl = null; if (this.ml) this.ml.pageFor(p); this.view.x = p.x; this.view.y = p.y; } this.draw(); }      // (drawn at once: the map is there the moment it opens)
  get size() { return { w: this.cv.clientWidth, h: this.cv.clientHeight }; }
  toScreen(x, y) { const { w, h } = this.size; return [w / 2 + (x - this.view.x) * this.view.s, h / 2 - (y - this.view.y) * this.view.s]; }
  toKm(px, py) { const { w, h } = this.size; return { x: this.view.x + (px - w / 2) / this.view.s, y: this.view.y - (py - h / 2) / this.view.s }; }
  at(p) { return this.ml ? this.ml.spot(this, p) : this.toScreen(p.x, p.y); }          // (null: it lies on another page of the map)
  pan(dx, dy) { this.gl = null; this.view.x += dx / this.view.s; this.view.y -= dy / this.view.s; this.clamp(true); this.redraw(); }
  zoomAt(f, px, py) {
    this.gl = null; const before = this.toKm(px, py);
    this.view.s = Math.min(MAX_S, Math.max(this.ml ? this.ml.minS() : MIN_S, this.view.s * f));
    const after = this.toKm(px, py); this.view.x += before.x - after.x; this.view.y += before.y - after.y;
    this.clamp(true); this.redraw();
  }
  zoom(f) { const { w, h } = this.size; this.zoomAt(f, w / 2, h / 2); }
  // to a place, in a fifth of a second (at once with Settings > Calm)
  glide(x, y, s = this.view.s) {
    s = Math.min(MAX_S, Math.max(this.ml ? this.ml.minS() : MIN_S, s)); const v = this.view, a = { ...v }, t0 = performance.now(), far = Math.hypot(x - a.x, y - a.y) * Math.max(a.s, s) > 2400, g = (this.gl = {}), step = () => {
      if (this.gl !== g || this.gone) return; const k = access.calm || far ? 1 : Math.min(1, (performance.now() - t0) / 200), e = 1 - (1 - k) ** 3; v.s = a.s * (s / a.s) ** e; const q = s === a.s ? e : (1 / a.s - 1 / v.s) / (1 / a.s - 1 / s); v.x = a.x + (x - a.x) * q; v.y = a.y + (y - a.y) * q;
      this.clamp(!far); this.draw(); if (k < 1) requestAnimationFrame(step); else this.gl = null;
    }; step();
  }
  clamp(drag) {
    if (this.ml) { this.ml.clamp(this.view, drag); return; }
    const H = this.o.data.size_km[1]; this.view.x = Math.min(16, Math.max(0, this.view.x)); this.view.y = Math.min(H, Math.max(0, this.view.y));
  }
  // ---------------------------------------------------------------- a tap
  click(px, py) {
    if (this.o.tapped && this.o.tapped()) return;          // (the open sheet or menu of the page closes first)
    const spot = this.spotAt(px, py); if (spot) { spot.open(); return; }
    if (this.cardEl) { this.closeCard(); this.redraw(); return; }
    if (this.ml && this.ml.tap(this, px, py)) return;          // (a round picture at the edge: the page of a far realm)
    // a town or camp of the land: its card (ride there, mark it)
    const t = this.ml && (this.ml.hit(this, px, py) || this.townAt(px, py));
    if (t) { this.card(t, px, py); return; }
    this.setMark(this.toKm(px, py));
  }
  setMark(km) { this.o.onWaypoint(km); this.plan(); if (km && this.cv) this.markCard(); else { this.closeCard(); this.redraw(); } }
  // the nearest thing under the finger, 22 px round it at the least
  spotAt(px, py) { let best = null, bd = 1e9; for (const q of this.spots || []) { const d = Math.hypot(q.x - px, q.y - py); if (d < Math.max(23, q.r + 6) && d - (q.first || 0) < bd) { bd = d - (q.first || 0); best = q; } } return best; }
  // inside the walls of a town that is drawn small
  townAt(px, py) { if (this.view.s >= TOWN_S) { const n = (this.townNames || []).find((b) => px > b[0] - 6 && px < b[2] + 6 && py > b[1] - 12 && py < b[3] + 12); return n ? n.t : null; } if (this.view.s < LAND_S) return null; const k = this.toKm(px, py); return this.ml.land.spec.settlements.find((t) => t.walled && t.name && this.ml.shows(t) && Math.max(Math.abs(k.x - t.x), Math.abs(k.y - t.y)) < t.wallS) || null; }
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
  // the controller's X: the sign under the cross, or a mark there; X again: the card's own Mark
  padMark() { const b = this.cardEl && this.cardEl.querySelector('[data-ui=map_mark]'); if (b) { b.click(); return; } const { w, h } = this.size; this.click(w / 2, h / 2); }
  redraw() { if (this.raf) return; this.raf = requestAnimationFrame(() => { this.raf = 0; if (!this.gone) this.draw(); }); }

  // ---------------------------------------------------------------- the card
  far(p) { const me = this.o.player(); return me ? Math.hypot(p.x - me.x, p.y - me.y) * 1000 : 0; }
  // the places a ride by card starts from: the gates of the walled towns, the relay houses, and where the road comes into a camp or hermitage.  -> { here, near: the nearest one he knows }
  rideFrom(me) {
    const L = this.ml.land, E = L.explore, lang = this.o.lang(), out = []; if (!me) return { here: null, near: null };
    for (const t of L.spec.settlements) {
      if (!t.name || Math.hypot(t.x - me.x, t.y - me.y) > 12 || !(E.found.has(t.id) || E.seenAt(t.x, t.y)) || (E.open && !E.open(t))) continue;
      if (t.walled) for (const g of gatesOf(t, this.ml.builtTown && this.ml.builtTown(t.name))) out.push({ ...g, kind: 'gate', name: `${lang === 'hi' ? g.hi : g.en}, ${this.ml.nameOf(t, lang)[0]}` });
      else if (/camp|ashrama|fort/.test(t.kind) && Math.hypot(t.x - me.x, t.y - me.y) < 0.8 && E.gateOf) { const q = E.gateOf(t); out.push({ x: q.x, y: q.y, kind: 'camp', name: this.ml.nameOf(t, lang)[0] }); }
    }
    for (const p of this.relays()) if (E.seenAt(p.x, p.y)) out.push({ ...p, name: mw(lang, p.word) });
    for (const q of out) q.m = Math.hypot(q.x - me.x, q.y - me.y) * 1000; out.sort((a, b) => a.m - b.m);
    return { here: out[0] && out[0].m < RIDE_M ? out[0] : null, near: out[0] || null };
  }
  relays() { return this.rel || (this.rel = (this.ml.land.spec.pois || []).filter((p) => p.kind === 'fast_travel').map((p) => ({ x: p.x, y: p.y, id: p.id, kind: 'relay', word: /doab/.test(p.id) ? 'relay_doab' : 'relay_kj' }))); }
  // a town's card: what it is, how far, a ride there (found places), a mark
  card(t, px, py) {
    const lang = this.o.lang(), E = this.ml.land.explore, me = this.o.player(), found = E.found.has(t.id) || E.seenAt(t.x, t.y), travel = found && E.travelPlaces().some((q) => q.id === t.id), shut = E.open && !E.open(t);
    let why = null, from = null; if (travel) { const c = E.canTravel(); if (!c.ok) why = lw(lang, c.why); else { const r = this.rideFrom(me); if (!r.here) { why = mw(lang, 'from_gate'); from = r.near; } } } else if (!found) why = shut ? mw(lang, 'opens', { n: t.from }) : lw(lang, 'travel_far');
    // (in the town itself there is nowhere to ride to)
    const inIt = me && Math.hypot(t.x - me.x, t.y - me.y) < (t.wallS || t.size * 0.5 || 0.1), a = this.ml.nameOf(t, lang)[0];
    this.openCard({ t, x: t.x, y: t.y, name: a, what: lw(lang, t.kind), here: inIt, note: travel && !inIt ? lw(lang, 'travel_mins', { m: E.rideMinutes(t, me) }) : '', why: inIt ? null : why, from: inIt ? null : from, ride: travel && !inIt ? () => E.travel(t, me) : null, sign: { pic: t.walled ? 'palace' : /camp/.test(t.kind) ? 'tent' : t.kind === 'ashrama' ? 'flame' : 'roof', color: TONE.travel } });
  }
  markCard() { const w = this.o.waypoint(); if (w) this.openCard({ x: w.x, y: w.y, name: mw(this.o.lang(), 'your_mark'), what: '', mine: true }); }
  signCard(b) {
    const lang = this.o.lang(), goal = FIX.has(b.kind) && this.o.goal ? this.o.goal() : null, loc = b.location && this.o.locName && this.o.locName(b.location), at = loc ? loc[lang] || loc.en : '', kind = b.what || this.kindWord(b);
    const title = goal && Math.hypot(goal.x - b.x, goal.y - b.y) < 0.03 ? goal.text || goal.name : (b.missionId && this.o.missionName && this.o.missionName(b.missionId)) || b.label || at || kind;
    this.openCard({ x: b.x, y: b.y, name: title, what: [kind, at].filter((q, i, l) => q && q !== title && l.indexOf(q) === i).join(' · '), sign: b, town: null });
  }
  kindWord(b) {
    const lang = this.o.lang(); if (b.kind === 'gate' || b.kind === 'relay') return mw(lang, b.kind); if (b.kind === 'near') return mw(lang, b.show === 'shops' ? 'shop' : 'place'); if (FIX.has(b.kind)) return mw(lang, 'goal');
    if (BLIP_KINDS[b.kind]) return kindLabel(b.kind, lang); const w = { event_red: 'event_blip', person: 'person' }[b.kind] || b.kind, s = this.o.t(w); return s === w ? '' : s;
  }
  // one of a group: a list of them, 44 px a row, or closer where they stand apart
  groupCard(g) {
    const { w, h } = this.size, q = g.all.map((o) => o.b), xs = q.map((b) => b.x), ys = q.map((b) => b.y), wide = Math.max(Math.max(...xs) - Math.min(...xs), 1e-4), high = Math.max(Math.max(...ys) - Math.min(...ys), 1e-4);
    const s = Math.min((w - 200) / wide, (h - 160) / high, 3200); let least = 1e9; for (let i = 0; i < q.length; i++) for (let j = 0; j < i; j++) least = Math.min(least, Math.hypot(q[i].x - q[j].x, q[i].y - q[j].y) * s);
    if (q.length > 5 || (q.length > 2 && s > this.view.s * 1.6 && least > GAP)) { if (s > this.view.s * 1.25) { this.closeCard(); this.glide((Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...ys) + Math.min(...ys)) / 2, s); return; } }
    this.openCard({ x: g.tx, y: g.ty, list: q, name: mw(this.o.lang(), 'places', { n: q.length }), km: { x: g.b.x, y: g.b.y } });
  }
  // c: { x, y (km), name, what, note, why, from, ride(), t (a town), sign (a blip), list, mine (his own mark), here }
  openCard(c) {
    this.closeCard(); const lang = this.o.lang(), el = document.createElement('div'); el.className = 'mp-card mp-over' + (c.list ? ' list' : ''); el.dataset.ui = 'map_card';
    const at = c.km || c, wp = this.o.waypoint && this.o.waypoint(), mine = c.mine || (wp && Math.hypot(wp.x - at.x, wp.y - at.y) < 0.004), far = farText(this.far(at), lang), b = (ui, word, cls = '') => `<button type="button" data-f="p" data-ui="${ui}" class="${cls}">${esc(word)}</button>`;
    el.innerHTML = `<div class="mc-top"><span class="mc-pic"></span><div class="mc-t"><b>${esc(c.name)}</b><small>${esc([c.what, c.here ? mw(lang, 'here') : far, c.note].filter(Boolean).join(' · '))}</small></div>` +
      (c.list ? '' : `<div class="mp-card-b">${c.ride ? `<button type="button" data-f="p" data-ui="map_ride" class="gold" ${c.why ? 'disabled' : ''}>${esc(mw(lang, 'go'))}</button>` : ''}${c.from ? b('map_gate', mw(lang, c.from.kind === 'relay' ? 'to_relay' : 'to_gate')) : ''}${c.here ? '' : b('map_mark', mw(lang, mine ? 'unmark' : 'mark'))}</div>`) + `<button type="button" class="mc-x" data-f="p" data-ui="map_close" aria-label="${esc(mw(lang, 'close'))}">✕</button></div>` +
      (c.why ? `<small class="why">${esc(c.why + (c.from ? `. ${c.from.name}: ${farText(c.from.m, lang)}` : ''))}</small>` : '') + (c.list ? '<div class="mc-list"></div>' : '');
    this.host.appendChild(el); this.cardEl = el; this.cardFor = c.t || c;
    const on = (id, f) => { const e = el.querySelector(`[data-ui=${id}]`); if (e) e.addEventListener('click', (ev) => { ev.stopPropagation(); f(e); }); };
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    on('map_close', () => { this.closeCard(); this.redraw(); });
    on('map_mark', () => { if (mine) this.setMark(null); else { this.o.onWaypoint({ x: at.x, y: at.y }); this.plan(); this.closeCard(); this.redraw(); } });
    on('map_gate', () => { this.o.onWaypoint({ x: c.from.x, y: c.from.y }); this.plan(); this.closeCard(); this.redraw(); });
    const ride = el.querySelector('[data-ui=map_ride]');
    // (one tap took him across the land in the middle of looking at the map: the first asks, the second goes)
    if (ride && c.ride && !c.why) ride.addEventListener('click', (e) => { e.stopPropagation(); if (!ride.dataset.sure) { ride.dataset.sure = '1'; ride.textContent = this.o.t('go_sure'); return; } this.closeCard(); if (this.o.resume) this.o.resume(); c.ride(); });
    if (!this.cv) return;
    const pic = el.querySelector('.mc-pic'); if (c.mine) pic.appendChild(iconCanvas('waypoint', 36)); else if (c.list) pic.remove(); else pic.appendChild(signCanvas(c.sign || { kind: 'near', pic: 'roof' }, 36));
    if (c.list) { const box = el.querySelector('.mc-list'); for (const q of c.list) { const r = document.createElement('button'); r.type = 'button'; r.dataset.f = 'p'; r.dataset.ui = 'map_row'; r.className = 'mc-row'; r.appendChild(signCanvas(q, 30)); const t = document.createElement('span'); t.textContent = (q.missionId && this.o.missionName && this.o.missionName(q.missionId)) || q.label || this.kindWord(q); r.appendChild(t); const d = document.createElement('small'); d.textContent = farText(this.far(q), lang); r.appendChild(d); r.addEventListener('click', (e) => { e.stopPropagation(); this.signCard(q); }); box.appendChild(r); } }
    if (this.o.carded) this.o.carded(el);
    // what he chose stays in view over the card
    const p = this.at(at), { w, h } = this.size, low = h - (el.offsetHeight || 70) - 34; if (p && (p[1] > low || p[1] < 60 || p[0] < 30 || p[0] > w - 76)) { const k = this.toKm(p[0] - Math.min(w - 110, Math.max(60, p[0])) + w / 2, p[1] - Math.min(low - 10, Math.max(90, p[1])) + h / 2); this.glide(k.x, k.y); } else this.redraw();
  }
  // the sign on the map whose card is open: it has a ring
  picked(L) { const f = this.cardFor; if (!f || f.mine) return null; const c = f.km || f; return [...L.goals, L.next, ...L.groups, ...L.towns].find((q) => q && !q.drawn && ((q.b && Math.hypot(q.b.x - c.x, q.b.y - c.y) < 1e-6) || (q.p && q.p.t === f) || (q.all && q.all.some((o) => o.b && Math.hypot(o.b.x - c.x, o.b.y - c.y) < 1e-6)))) || null; }
  closeCard() { if (this.cardEl) { this.cardEl.remove(); this.cardEl = null; this.cardFor = null; if (this.o.carded) this.o.carded(null); } }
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
    item((x) => { x.lineCap = 'round'; x.strokeStyle = '#7a2f1d'; x.lineWidth = 7; x.beginPath(); x.moveTo(3, 18); x.lineTo(23, 8); x.stroke(); x.strokeStyle = '#f7ecd0'; x.lineWidth = 4; x.stroke(); }, lw(lang, 'road'));
    item((x) => { x.lineCap = 'round'; x.strokeStyle = '#2f6f8f'; x.lineWidth = 6; x.beginPath(); x.moveTo(3, 8); x.quadraticCurveTo(13, 20, 23, 12); x.stroke(); }, lw(lang, 'river'));
    item((x) => { x.fillStyle = '#f4ead6'; x.strokeStyle = '#1b140d'; x.lineWidth = 1.5; for (let k = -1; k <= 1; k++) { x.beginPath(); x.arc(13 + k * 5, 13, 2.6, 0, Math.PI * 2); x.fill(); x.stroke(); } }, lw(lang, 'ford'));
    item((x) => { x.fillStyle = '#d9c79e'; x.fillRect(3, 3, 20, 20); x.strokeStyle = '#9a7b52'; x.strokeRect(3.5, 3.5, 19, 19); }, lw(lang, 'unexplored'));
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
  // ---------------------------------------------------------------- which sign stands where
  // What is never covered: the hero, the goal, his mark, the next story.  Then the pictures of the towns, then all other signs, in groups.
  layout(w, h) {
    const s = this.view.s, lang = this.o.lang(), me = this.o.player(), wp = this.o.waypoint(), fixed = [], out = { me: null, goals: [], mark: null, next: null, towns: [], groups: [], areas: [] }, seen = (x, y) => !this.ml || this.ml.seen(x, y);
    const inView = (x, y, m) => x > -m && y > -m && x < w + m && y < h + m, meP = me && this.at(me); if (meP) { out.me = { x: meP[0], y: meP[1], r: R_ME }; fixed.push(out.me); }
    // a step aside, where nothing of the fixed ones is; up first
    const free = (x, y, r) => fixed.every((f) => Math.hypot(f.x - x, f.y - y) >= f.r + r), aside = (x, y, r) => { if (free(x, y, r)) return [x, y]; for (const k of [r + R_ME + 1, r + R_ME + 9, r + R_ME + 20, r + R_ME + 34]) for (const a of [-0.5, -0.25, -0.75, 0, 1, 0.5, 0.25, 0.75]) { const X = x + Math.cos(a * Math.PI) * k, Y = y + Math.sin(a * Math.PI) * k; if (free(X, Y, r)) return [X, Y]; } return [x, y]; };
    const fix = (b, x, y, r) => { const [X, Y] = aside(x, y, r), q = { b, x: X, y: Y, tx: x, ty: y, r }; fixed.push(q); return q; };
    // (what lies on another page of the map stands beside that page's round picture; only the goal, the mark and the next story do)
    const away = (p) => this.ml && s >= 19 && realmAt(p.x, p.y) !== this.ml.page, where = (p) => { if (!away(p)) return this.at(p); const c = this.ml.circles(this).find((q) => q.to === realmAt(p.x, p.y)); return c ? [c.x + (c.x < w / 2 ? 47 : -47), c.y - 8] : null; };
    const rest = [], blips = this.o.blips(), nextId = this.o.nextId ? this.o.nextId() : null, story = blips.find((b) => b.id && b.id === nextId) || blips.filter((b) => b.kind === 'giver').sort((a, b) => this.far(a) - this.far(b))[0], land = s < LAND_S && s >= 19, all = s < 19;
    if (wp) { const p = where(wp); if (p) out.mark = fix({ kind: 'waypoint', x: wp.x, y: wp.y }, p[0], p[1], 14); }
    for (const b of blips) {
      const p = where(b); if (!p) continue; const [x, y] = p, clue = clueArea(b.kind, b, me);
      // Clues mode (guidance.js): the objective and the story's givers as a rough circle, not a pin, until close.  A rumour: a rough circle with its note (doc 18 CU1)
      if ((clue || (b.kind === 'rumour' && b.area > 0)) && !away(b)) { if (clue || (this.show.finds && !land && !all)) out.areas.push({ b, clue, x, y }); continue; }
      if (FIX.has(b.kind)) { if (inView(x, y, 40)) out.goals.push(fix(b, x, y, R_GOAL)); continue; }
      if (b === story) { if (this.show.story && inView(x, y, 40)) out.next = [b, x, y]; continue; }
      const k = showOf(b); if (all || land || away(b) || (k && !this.show[k])) continue; rest.push({ b, x, y });
    }
    if (out.next) out.next = fix(...out.next, 17);
    const own = (b) => { const p = away(b) ? null : this.at(b); if (p && inView(p[0], p[1], 80)) rest.push({ b, x: p[0], y: p[1] }); };
    if (!land && !all) {
      const twin = (x, y, m) => blips.some((q) => q.kind !== 'giver' && !FIX.has(q.kind) && Math.hypot(q.x - x, q.y - y) * 1000 < m);
      for (const p of this.o.places()) if (seen(p.x, p.y) && this.show[showOf(p)] !== false) own({ ...p });
      if (this.ml && this.show.travel) { if (s >= 110) for (const r of this.relays()) if (seen(r.x, r.y)) own({ ...r, label: mw(lang, r.word), color: TONE.travel }); if (s >= TOWN_S) for (const t of this.ml.land.spec.settlements) if (t.walled && t.name && seen(t.x, t.y)) for (const g of gatesOf(t, this.ml.builtTown(t.name))) own({ kind: 'gate', id: g.id, x: g.x, y: g.y, label: lang === 'hi' ? g.hi : g.en, color: TONE.travel, rank: 9 }); }
      const ch = this.o.chapter(); if (this.o.location) for (const [id, pic, from, en, hi, c0 = 1, c1 = 18, show = 'finds'] of NEAR) { if (s < from || ch < c0 || ch > c1 || !this.show[show]) continue; const k = this.o.location(id); if (!k || !seen(k.x, k.y) || twin(k.x, k.y, show === 'shops' ? 25 : 12)) continue; own({ kind: 'near', id, pic, show, x: k.x, y: k.y, label: lang === 'hi' ? hi : en, color: TONE[show === 'finds' ? 'place' : show], rank: 9 }); }
    }
    // the towns: a walled one drawn large enough needs no picture; the signs that stand in one drawn small are counted at its picture
    if (this.ml) for (const p of this.ml.places(this, w, h)) {
      const t = p.t, half = (t.walled ? t.wallS : t.size * 0.5) * s, drawn = t.walled && half * 2 >= 60, q = { p, half, drawn, all: [] }; if (!drawn) { const near = Math.max(p.big ? 26 : 0, half); const inside = p.big ? rest.filter((o) => Math.hypot(o.x - p.x, o.y - p.y) < near + 8) : []; if (inside.length > 1) { q.all = inside; for (const o of inside) rest.splice(rest.indexOf(o), 1); } Object.assign(q, fix(null, p.x, p.y, p.big ? 19 : 14)); }
      out.towns.push(q);
    }
    out.groups = groupSigns(rest.map((q) => (dress(q.b), q)), fixed, GAP); out.fixed = fixed; return out;
  }
  // what the finger can meet: the dearest first where two are near
  tapSpots(L) {
    const S = []; if (L.mark) S.push({ x: L.mark.x, y: L.mark.y, r: 16, first: 6, open: () => this.markCard() });
    for (const q of [...L.goals, ...(L.next ? [L.next] : [])]) S.push({ x: q.x, y: q.y, r: 17, first: 6, open: () => this.signCard(q.b) });
    for (const g of L.groups) S.push({ x: g.x, y: g.y, r: 14, open: () => (g.all.length > 1 ? this.groupCard(g) : this.signCard(g.b)) });
    for (const t of L.towns) if (!t.drawn) S.push({ x: t.x, y: t.y - 4, r: 18, open: () => this.card(t.p.t) });
    return S;
  }

  // ---------------------------------------------------------------- the words
  // the words beside the signs: the story's first, then the places, then work and the rest.  Each takes free room at its sign (right, left, under, over
  // it); one that finds none is left out and comes back when the map is zoomed in.  this.wordBoxes: where they stand (test_text.mjs)
  drawWords(ctx, words, marks, names) {
    const taken = names.slice(), hi = this.o.lang() === 'hi', px = hi ? 14 : 13; this.wordBoxes = []; this.wordsOut = [];
    ctx.font = `600 ${px}px system-ui, sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = '#fbf1d8';
    for (const o of words.sort((a, b) => a.rank - b.rank)) {
      if (o.kind && this.wordBoxes.some((q) => q.text === o.text)) continue;          // ("Side work" twice says no more than once; two houses' own names stay)
      const tw = ctx.measureText(o.text).width, hh = 8, gap = o.r + 3;
      const at = [[o.x + gap, o.y], [o.x - gap - tw, o.y], [o.x - tw / 2, o.y + o.r + 9], [o.x - tw / 2, o.y - o.r - 9]].find(([x, y]) => {
        const b = [x - 2, y - hh, x + tw + 2, y + hh]; if (b[0] < 2 || b[1] < 2 || b[2] > this.size.w - 2 || b[3] > this.size.h - 2) return false;
        if (taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1])) return false;
        return !marks.some((m) => Math.hypot(m.x - Math.max(b[0], Math.min(b[2], m.x)), m.y - Math.max(b[1], Math.min(b[3], m.y))) < m.r - 1);
      });
      if (!at) { this.wordsOut.push(o.text); continue; }
      const b = [at[0] - 2, at[1] - hh, at[0] + tw + 2, at[1] + hh]; taken.push(b); this.wordBoxes.push({ text: o.text, box: b });
      ctx.fillStyle = o.ink; ctx.strokeText(o.text, at[0], at[1]); ctx.fillText(o.text, at[0], at[1]);
    }
    return taken;
  }
  // names along the streets and over the quarters of a town, on what room is left; turned as the street runs
  drawStreets(ctx, taken, marks, w, h) {
    const s = this.view.s, lang = this.o.lang(), hi = lang === 'hi', clash = (b) => b[0] < 2 || b[1] < 2 || b[2] > w - 2 || b[3] > h - 2 || taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]) || marks.some((m) => m.x + m.r > b[0] && m.x - m.r < b[2] && m.y + m.r > b[1] && m.y - m.r < b[3]);
    this.streetWords = []; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    if (s >= 480 && s < 2200) for (const [x, y, en, dv] of QUARTERS) { if (!this.ml.seen(x, y)) continue; const [X, Y] = this.toScreen(x, y), t = hi ? dv : en.toUpperCase(); ctx.font = `700 ${hi ? 16 : 14}px ${SERIF(lang)}`; if ('letterSpacing' in ctx) ctx.letterSpacing = hi ? '0px' : '1.5px'; const tw = ctx.measureText(t).width / 2 + 4, b = [X - tw, Y - 10, X + tw, Y + 10]; if (!clash(b)) { taken.push(b); this.streetWords.push(t); ctx.strokeStyle = 'rgba(251,241,216,0.92)'; ctx.lineWidth = 4; ctx.strokeText(t, X, Y); ctx.fillStyle = '#6b2f1c'; ctx.fillText(t, X, Y); } if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; }
    for (const [x0, y0, x1, y1, from, en, dv] of STREETS) {
      if (s < from || !this.ml.seen((x0 + x1) / 2, (y0 + y1) / 2)) continue; const [a, b] = this.toScreen(x0, y0), [c, d] = this.toScreen(x1, y1), up = Math.abs(d - b) > Math.abs(c - a), t = hi ? dv : en; ctx.font = `italic 600 ${hi ? 14 : 13}px ${SERIF(lang)}`; const tw = ctx.measureText(t).width / 2 + 4, lo = Math.max(up ? Math.min(b, d) : Math.min(a, c), 4), top = Math.min(up ? Math.max(b, d) : Math.max(a, c), (up ? h : w) - 4); if (top - lo < tw * 2) continue;
      for (const k of [0.5, 0.3, 0.7, 0.12, 0.88]) { const m = Math.min(top - tw, Math.max(lo + tw, lo + (top - lo) * k)), X = up ? a : m, Y = up ? m : b, q = up ? [X - 9, Y - tw, X + 9, Y + tw] : [X - tw, Y - 9, X + tw, Y + 9]; if (clash(q)) continue; taken.push(q); this.streetWords.push(t); ctx.save(); ctx.translate(X, Y); if (up) ctx.rotate(-Math.PI / 2); ctx.strokeStyle = 'rgba(251,241,216,0.9)'; ctx.lineWidth = 3; ctx.strokeText(t, 0, 0); ctx.fillStyle = '#4a2f1c'; ctx.fillText(t, 0, 0); ctx.restore(); break; }
    }
  }
  // the parts of the page that lie over the map (.mp-over): no name under them
  overs() { const c = this.cv.getBoundingClientRect(), out = []; for (const e of this.host.querySelectorAll('.mp-over')) { const b = e.getBoundingClientRect(); if (b.width) out.push([b.left - c.left - 3, b.top - c.top - 3, b.right - c.left + 3, b.bottom - c.top + 3]); } const p = this.o.overs ? this.o.overs() : []; for (const b of p) if (b.width) out.push([b.left - c.left - 3, b.top - c.top - 3, b.right - c.left + 3, b.bottom - c.top + 3]); return out; }

  draw() {
    const cv = this.cv, ctx = this.ctx, dpr = Math.min(3.5, window.devicePixelRatio || 1);          // (every point of the screen: at 2 the names and marks were stretched on a phone of 2.6; it is drawn when it is moved, not all the time)
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; const t0 = performance.now();
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); this.dpr = dpr;
    ctx.fillStyle = '#2b2218'; ctx.fillRect(0, 0, w, h);
    if (this.ml) this.ml.clamp(this.view);          // (the legend jumps to a mark, also in a far realm)
    const D = this.o.data, s = this.view.s, chapter = this.o.chapter(), lang = this.o.lang(), hi = lang === 'hi';
    // the land's painted relief and Bharata round it (else, for the first moment, the plan's biome colours), its rivers, roads, towns and fords, and the fog over what he has not seen
    if (!(this.ml && this.ml.drawBase(ctx, this, w, h))) { const H = D.size_km[1], [bx, by] = this.toScreen(0, H); ctx.imageSmoothingEnabled = true; ctx.drawImage(this.base || (this.base = this.paintBase()), bx, by, 16 * s, H * s); }
    if (this.ml) { this.ml.drawVectors(ctx, this, w, h); this.ml.drawFog(ctx, this); }
    // where each sign stands, before a name is written: no name under a sign, no sign on another
    const L = this.layout(w, h), marks = [], ui = this.overs(), card = this.cardEl && this.cardEl.getBoundingClientRect(), top = card && this.cv.getBoundingClientRect().top; let scale = this.scaleAt(w, h, s, this.low || 0); if (card && card.right - this.cv.getBoundingClientRect().left > scale.box[0] - 4 && card.bottom - top > scale.box[1]) scale = this.scaleAt(w, h, s, h - (card.top - top) - 2);          // (over the card, not under it)
    for (const b of [...ui, scale.box]) { const q = Math.min(b[2] - b[0], b[3] - b[1]) / 2, along = (a, z) => { const l = []; for (let v = a + q; v < z - q; v += q) l.push(v); l.push(z - q); return l; }; for (const y of along(b[1], b[3])) for (const x of along(b[0], b[2])) marks.push({ x, y, r: q, ui: true }); }
    if (this.ml) this.ml.marksOf(this, marks);          // (the round pictures of the far realms)
    for (const f of L.fixed) marks.push({ x: f.x, y: f.y, r: f.r - 1 }); for (const g of L.groups) marks.push({ x: g.x, y: g.y, r: R_SIGN + (g.all.length > 1 ? 4 : 0) });
    for (const q of [...L.fixed, ...L.groups]) if (q.tx !== undefined) { const n = Math.floor(Math.hypot(q.x - q.tx, q.y - q.ty) / 8); for (let k = 0; k < n; k++) marks.push({ x: q.tx + (q.x - q.tx) * k / n, y: q.ty + (q.y - q.ty) * k / n, r: 5 }); }          // (nor on the thin line to a sign's true spot)
    // the regions: bent borders, names, a lock on those the story has not opened; the rivers' and hills' names; the far realms' round pictures
    // (nor do their names stand on the gold way)
    const rt = this.wayLine(), way = []; if (rt && this.ml && s >= 19) for (let i = 1; i < rt.length && way.length < 600; i++) { const [ax, ay] = this.toScreen(rt[i - 1].x, rt[i - 1].y), [bx, by] = this.toScreen(rt[i].x, rt[i].y), n = Math.min(200, Math.ceil(Math.hypot(bx - ax, by - ay) / 10)); for (let k = 0; k < n; k++) { const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n; if (x > 0 && x < w && y > 0 && y < h) way.push({ x, y, r: 5 }); } }
    if (this.ml) this.ml.drawRegions(ctx, this, w, h, D.regions, chapter, lang, this.labels, marks.concat(way));
    this.uiBoxes = [...ui, scale.box]; const names = [...ui, scale.box, ...(this.ml ? this.ml.nameBoxes : [])]; this.townNames = [];
    // the watch's search area and the gold way (src/ui/radar.js)
    const hc = heatCircle(), hp = hc && this.at(hc); if (hp) {
      const [x, y] = hp, on = Math.floor(performance.now() / 420) % 2 === 0;
      ctx.fillStyle = on ? 'rgba(214,48,36,0.28)' : 'rgba(243,156,31,0.28)'; ctx.strokeStyle = on ? '#d63024' : '#f39c1f'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, Math.max(6, hc.r * s), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    if (rt && rt.length >= 2 && s >= 19 && (!this.ml || realmAt(rt[0].x, rt[0].y) === this.ml.page)) {
      ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath();
      rt.forEach((p, i) => { const [x, y] = this.toScreen(p.x, p.y); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.setLineDash(gpsRouteOk() ? [] : [12, 9]);         // no way found: dashed (doc 21 N2)
      ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 7.6; ctx.stroke(); ctx.strokeStyle = '#ffbf2e'; ctx.lineWidth = 5; ctx.stroke();
      ctx.setLineDash([]);
    }
    const me = this.o.player();
    for (const { b, clue, x, y } of L.areas) { if (clue) { const [cx, cy] = this.toScreen(clue.x, clue.y); drawClueArea(ctx, cx, cy, Math.max(12, clue.r * s), 2.5); } else drawRumourArea(ctx, x, y, Math.max(14, (b.area / 1000) * s), this.labels && s > 130 ? b.note : '', (b.x * 1000) % 7, 14); }
    // the towns: their pictures (gold: found, a ride there) and names; over the wall of one that is drawn large
    if (this.ml) {
      for (const q of L.towns) {
        const { p, half, drawn } = q, t = p.t; if (!drawn) { this.leader(ctx, q); this.ml.drawPlaceIcon(ctx, p, q.x, q.y); if (q.all.length) this.count(ctx, q.x + 17, q.y - 17, q.all.length); }
        if (!this.labels || (!p.big && s < 700)) continue; const a = this.ml.nameOf(t, lang)[0], text = p.big ? a.toUpperCase() : a, size = p.big ? Math.round(Math.min(20, Math.max(14, s * 0.018))) : 13, hw = (this.ml.nameWidth ? this.ml.nameWidth(ctx, text, size, p.big) : a.length * size * 0.72) / 2 + 5;
        let at; if (drawn) { const moat = Math.max(9, 34 * s / 1000) + size * 0.8, spots = [[p.x, p.y - half - moat], [p.x, p.y + half + moat], [p.x - half + hw, p.y - half - moat], [p.x + half - hw, p.y - half - moat], ...(s < TOWN_S ? [[p.x + half + moat + hw, p.y], [p.x - half - moat - hw, p.y]] : [])]; at = spots.find(([x, y]) => x - hw > 4 && x + hw < w - 4 && y > 14 && y < h - 14 && !marks.some((o) => o.x + o.r > x - hw && o.x - o.r < x + hw && o.y + o.r > y - size * 0.7 && o.y - o.r < y + size * 0.7) && !names.some((o) => o[2] > x - hw && o[0] < x + hw && o[3] > y - size * 0.7 && o[1] < y + size * 0.7)); if (!at) continue; }
        else at = nameSpot([q.x, q.y], p.big ? 37 : 23, hw, size * 0.7, size * 0.7, marks, names);
        const [nx, ny] = at, box = [nx - hw, ny - size * 0.7, nx + hw, ny + size * 0.7]; if (marks.some((o) => o.ui && o.x + o.r > box[0] && o.x - o.r < box[2] && o.y + o.r > box[1] && o.y - o.r < box[3]) || names.some((o) => o[2] > box[0] && o[0] < box[2] && o[3] > box[1] && o[1] < box[3])) continue;          // (no name on a name, none under a button)
        this.ml.drawName(ctx, text, null, nx, ny, size, p.big); names.push(box); this.townNames.push(Object.assign(box.slice(), { t }));
      }
      if (this.labels) this.ml.drawBharataNames(ctx, this, lang, w, h);
    }
    // the signs, then their words
    const picked = this.picked(L), words = [], say = (q, r, rank, ink) => { if (q === picked) r = Math.max(r, 24); const b = q.b, loc = b.location && this.o.locName && this.o.locName(b.location), t = b.label || (b.missionId && b.kind !== 'event' && this.o.missionName && this.o.missionName(b.missionId)) || (rank === 0 && loc && (loc[lang] || loc.en)) || (rank ? this.kindWord(b) : ''); if (t && this.labels && q.x > 4 && q.x < w - 4 && q.y > 4 && q.y < h - 4) words.push({ kind: !b.label && !b.missionId, text: t, x: q.x, y: q.y, r, rank, ink }); };
    for (const g of L.groups) { this.leader(ctx, g); drawMapSign(ctx, g.b, g.x, g.y, R_SIGN, g.all.length); if (s >= 380) say(g, R_SIGN + (g.all.length > 1 ? 4 : 0), g.b.kind === 'gate' ? 4 : g.b.kind === 'near' ? 3 : showOf(g.b) === 'work' ? 1 : 2, '#2a1a10'); }
    for (const q of [...L.goals, ...(L.next ? [L.next] : [])]) if (s >= 130) say(q, q.r, 0, '#7a1f10');
    const taken = this.drawWords(ctx, words, marks, names); if (this.ml && this.labels && s >= 480) this.drawStreets(ctx, taken, marks, w, h);
    // on top of all: the next story, the goal, his mark, he himself
    if (L.next) { this.leader(ctx, L.next); drawMapSign(ctx, L.next.b, L.next.x, L.next.y, 16); }
    for (const q of L.goals) { this.leader(ctx, q); drawMapSign(ctx, q.b, q.x, q.y, 17); }
    if (picked) { const g = picked; ctx.beginPath(); ctx.arc(g.x, g.y, 21, 0, Math.PI * 2); ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 3; ctx.stroke(); }
    if (L.mark) { this.leader(ctx, L.mark); ctx.save(); ctx.translate(L.mark.x, L.mark.y - (Math.hypot(L.mark.x - L.mark.tx, L.mark.y - L.mark.ty) < 2 ? 12 : 0)); drawIcon(ctx, 'waypoint', 1.35); ctx.restore(); }
    if (L.me) { ctx.save(); ctx.translate(L.me.x, L.me.y); drawIcon(ctx, 'you', 1.25, { rot: Math.PI - me.yaw }); ctx.restore(); }
    // the scale and north
    ctx.fillStyle = 'rgba(28,20,12,0.78)'; ctx.fillRect(...[scale.box[0], scale.box[1], scale.box[2] - scale.box[0], scale.box[3] - scale.box[1]]);
    ctx.fillStyle = '#f4ead6'; ctx.fillRect(scale.x, scale.y, scale.len, 2.5); ctx.font = `600 ${hi ? 14 : 13}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(scale.m >= 1000 ? `${scale.m / 1000} ${hi ? 'किमी' : 'km'}` : `${scale.m} ${hi ? 'मी' : 'm'}`, scale.x + scale.len / 2, scale.y - 4); ctx.font = 'bold 14px system-ui, sans-serif'; ctx.fillText('N', scale.box[0] + 12, scale.y + 1); ctx.beginPath(); ctx.moveTo(scale.box[0] + 12, scale.box[1] + 2); ctx.lineTo(scale.box[0] + 16, scale.box[1] + 8); ctx.lineTo(scale.box[0] + 8, scale.box[1] + 8); ctx.fill();
    this.spots = this.tapSpots(L);
    this.drawn = { names: names.slice(ui.length), icons: [...L.groups, ...L.fixed].map((q) => [q.x, q.y]), signs: L.groups.map((g) => ({ x: g.x, y: g.y, r: R_SIGN, n: g.all.length, kind: g.b.kind, id: g.b.id || '' })), fixed: L.fixed.map((f) => ({ x: f.x, y: f.y, r: f.r, kind: f === L.me ? 'you' : f.b ? f.b.kind : 'town' })) };          // (for the tests)
    this.ms = performance.now() - t0; if (this.o.changed) this.o.changed(this);
  }
  // a sign that stands a step aside: a thin line to its true spot
  leader(ctx, q) { if (q.tx === undefined || Math.hypot(q.x - q.tx, q.y - q.ty) < 2) return; ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(q.tx, q.ty); ctx.lineTo(q.x, q.y); ctx.stroke(); ctx.fillStyle = '#2a1a10'; ctx.beginPath(); ctx.arc(q.tx, q.ty, 2.8, 0, Math.PI * 2); ctx.fill(); }
  count(ctx, x, y, n) { ctx.beginPath(); ctx.arc(x, y, n > 9 ? 10 : 9, 0, Math.PI * 2); ctx.fillStyle = '#2a1a10'; ctx.fill(); ctx.strokeStyle = '#fbf1d8'; ctx.lineWidth = 1.4; ctx.stroke(); ctx.fillStyle = '#ffffff'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n), x, y + 0.5); }
  // the scale, at the lower right: at most 90 px long
  scaleAt(w, h, s, low) { const m = [50000, 25000, 10000, 5000, 2000, 1000, 500, 200, 100, 50, 20, 10].find((q) => (q / 1000) * s <= 90) || 10, len = (m / 1000) * s, x = w - 14 - len, y = h - low - 14; return { m, len, x, y, box: [Math.min(x - 30, w - 14 - 44 - 30), y - 22, w - 6, y + 8] }; }
}
const RIDE_M = 120;          // (so near a gate or a relay house he can ride by card)
const SERIF = (lang) => (lang === 'hi' ? '"Tiro Devanagari Hindi", "Noto Serif Devanagari", FreeSerif, serif' : 'Georgia, "Noto Serif", serif');
// where the name of a town of the land stands: over its icon, or beside or under it where no other icon and no other name lies
// (an icon of a job or a camp next door lay on the name).  at: its icon; up: how far over it; hw: half its width; top, low: how far
// it reaches over and under its line.  Returns [x, y] of the name's middle.
export function nameSpot(at, up, hw, top, low, marks, names = []) {
  const [x, y] = at, side = hw + 14, hits = (X, Y) => marks.filter((o) => o.x + o.r > X - hw && o.x - o.r < X + hw && o.y + o.r > Y - top && o.y - o.r < Y + low).length + names.filter((b) => b[2] > X - hw && b[0] < X + hw && b[3] > Y - top && b[1] < Y + low).length;
  let best = null, bn = 1e9; for (const [dx, dy] of [[0, -up], [0, top + 14], [side, 0], [-side, 0], [0, -up - 18], [side, -18], [-side, -18], [side, 18], [-side, 18], [0, top + 32], [0, -up - 34], [side, -36], [-side, -36], [side, 36], [-side, 36], [0, top + 48], [0, -up - 50], [side, -54], [-side, -54], [side, 54], [-side, 54], [0, top + 64], [side + 36, 0], [-side - 36, 0], [0, -up - 66]]) { const n = hits(x + dx, y + dy); if (n < bn) { bn = n; best = [x + dx, y + dy]; } if (!n) break; }
  return best;
}
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
