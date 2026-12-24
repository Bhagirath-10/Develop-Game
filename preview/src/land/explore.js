// What the hero has seen of the land (src/land): the map's fog of war (cells of 250 m round where he has been, kept in
// the save as the flag "mapseen"), the places found, the short ride between found towns and camps (fast travel:
// a horse or chariot ride shown as a card, time passes, he is set down at the place's gate), and the ferries (walk
// down to the water at a landing and the ferryman takes him and his horse across).
import { DOMAIN } from './spec.js';
import { DRY_H } from './towns.js';
import { lw, PLACE_HI } from './words.js';

const CELL = 0.25;                                   // km
const NX = Math.round((DOMAIN.x1 - DOMAIN.x0) / CELL), NY = Math.round((DOMAIN.y1 - DOMAIN.y0) / CELL);
const SEE = 0.5;                                     // km seen round the hero (more from high ground and on a horse)
export const TRAVEL_KINDS = new Set(['capital', 'city', 'town', 'camp', 'herders_camp', 'war_camp', 'hill_fort', 'fort', 'ashrama']);

export class LandExplore {
  // o: { land, world, state, game(), ctl(), place(x, y, deg), lang() }
  constructor(o) {
    Object.assign(this, o);
    this.seen = new Uint8Array(NX * NY);
    this.found = new Set();
    this.flagT = 0; this.dirty = false; this.flagSeen = null;
    this.ferryT = 0; this.busy = false; this.rev = 0;
  }
  idx(x, y) { const i = Math.floor((x - DOMAIN.x0) / CELL), j = Math.floor((y - DOMAIN.y0) / CELL); return i < 0 || j < 0 || i >= NX || j >= NY ? -1 : j * NX + i; }
  // a far realm's town (spec.js `from`) is known from the chapter that opens it, and on the map once he has been there
  open(s) { return !s.from || this.land.towns.chapter() >= s.from; }
  onMap(s) { return !s.from || (this.open(s) && (this.found.has(s.id) || this.seenAt(s.x, s.y))); }
  seenAt(x, y) { const k = this.idx(x, y); return k >= 0 && this.seen[k] > 0; }
  reveal(x, y, r) {
    let n = 0;
    for (let j = Math.floor((y - r - DOMAIN.y0) / CELL); j <= Math.floor((y + r - DOMAIN.y0) / CELL); j++) for (let i = Math.floor((x - r - DOMAIN.x0) / CELL); i <= Math.floor((x + r - DOMAIN.x0) / CELL); i++) {
      if (i < 0 || j < 0 || i >= NX || j >= NY) continue;
      const cx = DOMAIN.x0 + (i + 0.5) * CELL, cy = DOMAIN.y0 + (j + 0.5) * CELL;
      if ((cx - x) ** 2 + (cy - y) ** 2 > r * r) continue;
      const k = j * NX + i; if (!this.seen[k]) { this.seen[k] = 1; n++; }
    }
    if (n) { this.dirty = true; this.rev++; }
    return n;
  }
  // every frame (cheap): the cells round the hero, the places he comes to, the save's flag now and then
  update(dt, km, heroY) {
    const g = this.game();
    // a save loaded or a new game: the flag is read again
    const f = g && g.flags ? g.flags.get('mapseen') : undefined;
    if (g && f !== this.flagSeen) { this.flagSeen = f; this.fromFlag(f); }
    const riding = this.ctl() && this.ctl().mount && (this.ctl().mount.riding || this.ctl().mount.driving);
    const r = SEE + (riding ? 0.15 : 0) + Math.min(0.6, Math.max(0, (heroY - 8) / 250));
    if (!this.lastAt || Math.hypot(km.x - this.lastAt.x, km.y - this.lastAt.y) > 0.05) { this.lastAt = { x: km.x, y: km.y }; this.reveal(km.x, km.y, r); }
    for (const s of this.land.spec.settlements) {
      if (this.found.has(s.id) || !s.name || !this.open(s)) continue;
      if (Math.hypot(s.x - km.x, s.y - km.y) < s.size * 0.5 + 0.35) { this.found.add(s.id); this.dirty = true; this.rev++; if (g && g.hud && g.hud.toast && TRAVEL_KINDS.has(s.kind)) g.hud.toast(lw(this.lang(), 'found', { p: this.name(s) }), 2.5); }
    }
    this.flagT += dt;
    if (this.dirty && this.flagT > 4 && g && g.flags) { this.flagT = 0; this.dirty = false; this.flagSeen = this.toFlag(); g.flags.set('mapseen', this.flagSeen); }
    this.ferries(dt);
  }
  name(s) { return this.lang() === 'hi' ? PLACE_HI[s.id] || s.name : s.name; }
  // run lengths of the seen cells, as text; and the places found
  toFlag() {
    const out = []; let v = this.seen[0], n = 0;
    for (let k = 0; k < this.seen.length; k++) { if (this.seen[k] === v) n++; else { out.push(n.toString(36)); v = this.seen[k]; n = 1; } }
    out.push(n.toString(36));
    return (this.seen[0] ? '1' : '0') + ':' + out.join('.') + '|' + [...this.found].join(',');
  }
  fromFlag(f) {
    this.seen.fill(0); this.found.clear(); this.rev++;
    if (typeof f !== 'string' || !f.includes(':')) return;
    try {
      const [cells, found] = f.split('|'); let v = cells[0] === '1' ? 1 : 0, k = 0;
      for (const p of cells.slice(2).split('.')) { const n = parseInt(p, 36) || 0; if (v) this.seen.fill(1, k, Math.min(this.seen.length, k + n)); k += n; v = 1 - v; }
      for (const id of (found || '').split(',')) if (id) this.found.add(id);
    } catch { /* an old or broken flag: start again */ }
  }
  // the places one can ride to now (found, of the kinds with a stable or a camp)
  travelPlaces() { return this.land.spec.settlements.filter((s) => s.name && TRAVEL_KINDS.has(s.kind) && this.open(s) && (this.found.has(s.id) || this.seenAt(s.x, s.y))); }
  // can he ride from here now?  { ok, why }
  canTravel() {
    const g = this.game(); if (this.busy) return { ok: false, why: 'travel_busy' };
    if (g && ((g.heat && g.heat.level > 0) || (g.runner && g.runner.busy) || g.cine)) return { ok: false, why: g.heat && g.heat.level > 0 ? 'travel_wanted' : 'travel_busy' };
    return { ok: true };
  }
  rideMinutes(s, from) {
    const r = this.land.roads.route(from, { x: s.x, y: s.y });
    let L = 0; const pts = r || [from, { x: s.x, y: s.y }];
    for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    return Math.max(2, Math.round((L * 1.1) / 40 * 60));         // a chariot at 40 km/h (doc 04 B1)
  }
  // the ride: a card, time passes, the hero (and his horse) set down at the place's gate
  travel(s, from) {
    const c = this.canTravel(); if (!c.ok) return c;
    const mins = this.rideMinutes(s, from), to = this.gateOf(s);
    this.busy = true;
    const L = this.lang();
    const el = document.createElement('div'); el.className = 'land-ride';
    el.innerHTML = `<div class="lr-box"><b>${esc(lw(L, 'riding', { p: this.name(s) }))}</b><i><s></s></i><small>${esc(lw(L, 'travel_mins', { m: mins }))}</small></div>`;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('on'));
    const g = this.game();
    return new Promise((ok) => setTimeout(async () => {
      this.setDown(to.x, to.y, to.deg);
      if (g && typeof g.setHour === 'function' && g.hour != null) g.setHour((g.hour + mins / 60) % 24);
      this.reveal(to.x, to.y, SEE);
      // (the card stays up until the ground there is in: no empty land after the ride)
      try { await this.land.ready(to, 8000); } catch { /* go on */ }
      setTimeout(() => { el.classList.remove('on'); setTimeout(() => el.remove(), 400); this.busy = false; ok({ ok: true, mins }); }, 500);
    }, 1900));
  }
  // where one arrives at a place: in front of its south gate, or on its road
  gateOf(s) {
    if (s.walled) return { x: s.x, y: s.y - s.wallS - 0.05, deg: 0 };
    const to = this.arriveAt(s), h = (x, y) => this.land.fn.height(x, y);
    const L = this.land.towns.lay(s), free = (x, y, m) => !L.solids.some((o) => !o.ring && Math.hypot(s.x * 1000 + o.x - x * 1000, s.y * 1000 + o.y - y * 1000) < Math.hypot(o.hw, o.hd) + m);
    if (h(to.x, to.y) >= DRY_H && free(to.x, to.y, 0.5)) return to;
    // (the road ends in a river there, or in the middle at the well: the nearest dry and free spot, his face to the huts)
    const n = L.items.length || 1, mx = s.x + L.items.reduce((a, t) => a + t.x, 0) / n / 1000, my = s.y + L.items.reduce((a, t) => a + t.y, 0) / n / 1000;
    for (let r = 0.005; r < 0.4; r += 0.005) for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2, x = to.x + Math.cos(a) * r, y = to.y + Math.sin(a) * r;
      if (h(x, y) < DRY_H + 0.3 || !free(x, y, 2)) continue;
      return { x, y, deg: (Math.atan2(mx - x, my - y) * 180) / Math.PI };
    }
    return to;
  }
  arriveAt(s) {
    const node = this.land.roads.graph ? this.land.roads.nearestNode(s.x, s.y, 0.6) : -1;
    if (node >= 0) { const p = this.land.roads.graph.nodes[node]; return { x: p[0], y: p[1], deg: (Math.atan2(s.x - p[0], s.y - p[1]) * 180) / Math.PI }; }
    return { x: s.x, y: s.y - s.size * 0.5 - 0.04, deg: 0 };
  }
  // the hero and the horse or chariot under him moved to a km point
  setDown(x, y, deg) {
    const st = this.state, before = st.pos.clone();
    this.place(x, y, deg);
    const ctl = this.ctl(); const m = ctl && ctl.mount;
    if (m) {
      const d = st.pos.clone().sub(before);
      if (m.riding || m.driving) { m.shift(d); if (m.riding && m.horse) m.horse.pos.copy(st.pos); if (m.driving && m.chariot) m.chariot.pos.copy(st.pos); }
      else if (m.horse && m.horse.pos.distanceTo(before) < 40) { m.horse.pos.add(d); }
    }
  }
  // ferries: at a landing, walking down to the water, he is taken across
  ferries(dt) {
    if (this.busy) return;
    this.ferryT -= dt; if (this.ferryT > 0) return;
    const st = this.state, km = this.world.toWorldKm(st.pos);
    for (const f of this.land.spec.ferries) {
      if (!f.landings || f.landings.length < 2) continue;
      for (let i = 0; i < 2; i++) {
        if (Math.hypot(f.landings[i].x - km.x, f.landings[i].y - km.y) > 0.2) continue;
        const a = this.land.bank(f.landings[i]), b = this.land.bank(f.landings[1 - i]);
        const d = Math.hypot(a.x - km.x, a.y - km.y) * 1000; if (d > (a === f.landings[i] ? 16 : 9)) continue;
        // walking toward the water (the landing's water side)
        const fx = Math.sin(st.yaw), fy = -Math.cos(st.yaw);           // his facing (east, north)
        if (st.speed < 0.6 || fx * a.nx + fy * a.ny < 0.5) continue;
        const ground = this.world.heightAt(this.world.toLocal(km.x + a.nx * 0.006, km.y + a.ny * 0.006)) ?? 0;
        if (ground > 1.2 && d > 7) continue;
        this.crossing(f, a, b);
        return;
      }
    }
  }
  crossing(f, a, b) {
    this.busy = true; this.ferryT = 6;
    const L = this.lang(), river = f.riverName || lw(L, 'river');
    const el = document.createElement('div'); el.className = 'land-ride';
    el.innerHTML = `<div class="lr-box"><b>${esc(lw(L, 'ferry_cross', { r: river }))}</b><i><s></s></i></div>`;
    document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('on'));
    const g = this.game();
    setTimeout(() => {
      this.setDown(b.x - b.nx * 0.012, b.y - b.ny * 0.012, (Math.atan2(-b.nx, -b.ny) * 180) / Math.PI);
      if (g && typeof g.setHour === 'function' && g.hour != null) g.setHour((g.hour + 0.25) % 24);
      setTimeout(() => { el.classList.remove('on'); setTimeout(() => el.remove(), 400); this.busy = false; }, 700);
    }, 1500);
  }
  testApi() {
    let n = 0; for (const v of this.seen) n += v;
    return { seenCells: n, cells: NX * NY, found: [...this.found], travel: this.travelPlaces().map((s) => s.id), flag: (this.flagSeen || '').length, busy: this.busy };
  }
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export { CELL as FOG_CELL, NX as FOG_NX, NY as FOG_NY };
