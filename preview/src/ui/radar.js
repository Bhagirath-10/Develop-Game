// The radar (the mini-map, top right; doc 11 C1) in the GTA manner: round, turning with the camera so that up is
// where the camera looks, a north mark on its rim, the blips upright (the kinds table, src/ui/radar_kinds.js) and the
// far ones that matter held on the rim with an arrow, red dots for foes and the king's watch, the watch's search area
// flashing red and saffron while the hero is wanted (g.heat), and a gold GPS line to the way mark or the objective,
// planned over the built tiles' walk grid (src/game/nav.js) a few ms at a time and planned again as the hero moves.
// It looks out farther when the hero rides fast.  The pause map draws the same route (map.js gpsRoute()).
import * as THREE from 'three';
import { Nav, groundOf } from '../game/nav.js';
import { TileWays } from '../game/ways_tile.js';
import { LandNav } from '../game/nav_land.js';
import { overTiles } from '../game/ways_land.js';
import { blipSpec, drawBlip, drawRumourArea } from './radar_kinds.js';
import { access } from './access.js';
import { TileMapPainter } from './mappaint.js';
import { mapLand } from './mapland.js';
import { showsRoute, clueArea, drawClueArea } from './guidance.js';

const GOLD = '#f2c14e', DARK = '#1b140d';
const R_WALK = 210, R_FAST = 430;          // metres from the centre to the rim: on foot, riding at full gallop
const REPLAN_MS = 1500, REPLAN_M = 10;     // the route is planned again after 1.5 s of moving, or 10 m
const ARRIVED_M = 8;
const MOST_MS = 2000;                      // a search that has worked this long ends without a way (20 s at 3 ms a picture, less with the time between them)
let current = null;                         // the one radar (the pause map asks it for the route)

export function gpsRoute() { return current ? current.route : null; }
// was a way found (false: the line is only the direction, drawn dashed)
export function gpsRouteOk() { return current ? !!current.routeOk : true; }
// where the GPS goes now ({ x, y } km or null): the HUD's compass strip (hudmode.js)
export function gpsTarget() { return current ? current.target : null; }
export function heatCircle() { return current ? current.heatKm() : null; }
// plan the route to the target at once (the pause map after a new way mark; the game is paused then)
export function gpsPlanNow(ms = 40) { if (current) current.pump(performance.now(), ms, true); }

export class Radar {
  // o: { cv, world, state, camera, manifest, base, game() -> game or null, waypoint() -> km or null, phone }
  constructor(o) {
    this.o = o; this.cv = o.cv; this.ctx = o.cv.getContext('2d');
    this.cv.style.borderRadius = '50%';
    // the painted map of each built tile (src/ui/mappaint.js), made a few ms at a time after the tile has loaded
    this.painter = new TileMapPainter(o.world, o.manifest);
    this.nav = new Nav(o.world); this.landNav = new LandNav(o.world); this.felt = null;
    this.route = null; this.job = this.jobOf = null; this.target = null;
    this.planAt = { t: -1e9, x: 0, y: 0, tx: NaN, ty: NaN };
    this.R = R_WALK; this.speed = 0; this.last = null;
    this.heading = 0;                         // compass bearing of the camera (0 north, +pi/2 east)
    this.foes = []; this.foesT = 0;
    this.drawMs = []; this.planMs = 0; this.jobMs = 0;       // (the work of the search that runs, without the grids of the tiles)
    this._dir = new THREE.Vector3();
    current = this;
  }
  game() { return this.o.game ? this.o.game() : null; }
  heroKm() { return this.o.world.toWorldKm(this.o.state.pos); }

  // where the GPS goes: the way mark, else the blip of the lowest route number (the objective)
  targetKm() {
    const wp = this.o.waypoint && this.o.waypoint(); if (wp) return { x: wp.x, y: wp.y, kind: 'waypoint' };
    const g = this.game(); if (!g || !g.hud) return null;
    // (the goal whose words and metres stand on the screen comes first.  A goal that waits for another one has the newest mark: the line of the
    // night raid led away from the drain, to the healers' tents of the goal one may leave, while the metres beside the words grew)
    const own = g.hud.metresOf && g.hud.metresOf(), at = own && blipSpec(own.kind).route === 1 && g.blipPos(own); if (at) return { x: at.x, y: at.y, kind: own.kind };
    let best = null, rank = 1e9;
    for (const b of g.hud.blips.values()) {
      const r = blipSpec(b.kind).route; if (r === undefined || r >= rank) continue;
      const p = g.blipPos(b); if (!p) continue; best = { x: p.x, y: p.y, kind: b.kind }; rank = r;
    }
    return best;
  }
  heatKm() {
    const g = this.game(); const h = this.heatTest || (g && g.heat);     // (heatTest: the radar test's wanted level, main.js)
    if (!h || !(h.level > 0) || !h.lastSeen || !g.f0ToKm) return null;
    const c = g.f0ToKm(h.lastSeen); return { x: c.x, y: c.y, r: (h.searchRadius || 60) / 1000, level: h.level };
  }

  // no line yet: on with the plan in the frames between two pictures of the radar too (it is drawn ten times a second)
  hurry(now) { this.picture(); if (this.job && !this.route) this.pump(now, 4); }
  // how long after the last picture this one comes (a phone's radar is drawn on every third only: hurry counts the others)
  picture() { const t = performance.now(); this.gapMs = t - (this.pictureAt ?? -1e9); this.pictureAt = t; return t; }

  // the route: planned again when the target moves, after 1.5 s or 10 m of the hero's moving; the plan runs a few ms
  // a call; between plans the route's start follows the hero and the points he has passed drop off
  pump(now, budgetMs, force = false) {
    const me = this.heroKm(); const tg = this.targetKm(); this.target = tg;
    if (!tg || Math.hypot(tg.x - me.x, tg.y - me.y) * 1000 < ARRIVED_M) { this.route = null; this.job = this.jobOf = null; this.planAt.tx = NaN; return; }
    const P = this.planAt;
    const moved = Math.hypot(me.x - P.x, me.y - P.y) * 1000, tMoved = Math.hypot(tg.x - P.tx, tg.y - P.ty) * 1000;
    // (no way found last time to the same target: try again only now and then, a failed search is the costly kind)
    const want = !(tMoved < 6) || (this.route && !this.routeOk ? now - P.t > 6000 : moved >= (P.far ? 3 : 1) * REPLAN_M || (now - P.t >= (P.far ? 4 : 1) * REPLAN_MS && moved > 1.5) || !this.route);
    // another goal: no line to the old one while the new one is looked for (one who walks on takes his line with him)
    if (this.route && (tMoved > 30 || (tg.kind !== P.kind && !(tMoved < 6)))) this.route = null; P.kind = tg.kind;
    // a town's walls came in, a story's place was set up: the line made without them ran straight at the wall, planned again at once
    const built = groundOf(this.o.world), fresh = built !== P.built && this.route; if (built !== P.built) { P.built = built; if (fresh) this.job = this.jobOf = null; }
    // a plan still running while the hero has gone far from where it started (a gallop, a slow phone): start again
    // (twice at most: on a galloping horse and a slow phone it never came to an end)
    if (this.job && moved > 50 && (this.again = (this.again || 0) + 1) <= 2) this.job = this.jobOf = null;
    if (!this.job && (want || fresh) && (now - P.t > 400 || !(tMoved < 6) || force || fresh)) {
      // far, or off the built tiles: along the land's roads (src/land/roads.js); near in the town: the walk grid
      const land = o_land(this), far = land && (Math.hypot(tg.x - me.x, tg.y - me.y) > 1.2 || !this.o.world.tileAt(me.x, me.y) || !this.o.world.tileAt(tg.x, tg.y));
      const lr = far ? land.route(me, tg) : null;
      const open = land && !this.o.world.tileAt(me.x, me.y) && !this.o.world.tileAt(tg.x, tg.y);      // both on the open land: straight over it
      const people = this.game() && this.game().sys && this.game().sys.ways, feel = people && people.planner.tiles && people.planner.tiles.open;
      if (feel && (!this.felt || this.felt.open !== feel)) { this.felt = new TileWays(this.nav, feel, people.planner.tiles.wall); this.nav.far = true; }
      P.far = !!(lr || open || (land && Math.hypot(tg.x - me.x, tg.y - me.y) > 1.2));          // (no road helps: straight over the land and through the streets; the town's planner alone looks 1.3 km far and said "No road")
      if (P.far) { this.job = this.overLand(lr || [{ x: me.x, y: me.y }, { x: tg.x, y: tg.y }], { x: me.x, y: me.y }, feel ? this.felt : null); this.jobT = now; } else {       // (through the gates and streets of the places on the way: nav_land.js)
        // (as the people go, ways_tile.js: out of a yard, a lane or a house whose cells are shut the way is felt; the plan
        // alone failed there and the line was drawn straight through the houses)
        this.job = (feel ? this.felt : this.nav).plan({ x: me.x, y: me.y }, { x: tg.x, y: tg.y }); this.jobT = now; }
      P.t = now; P.x = me.x; P.y = me.y; P.tx = tg.x; P.ty = tg.y;
    }
    this.search(budgetMs, me, tg);
    // the route's start is the hero; points he has come near drop off
    const rt = this.route;
    if (rt && rt.length >= 2) {
      rt[0] = { x: me.x, y: me.y };
      while (rt.length > 2 && Math.hypot(rt[1].x - me.x, rt[1].y - me.y) * 1000 < 4) rt.splice(1, 1);
      const end = rt[rt.length - 1]; if (Math.hypot(end.x - tg.x, end.y - tg.y) * 1000 > 25) rt.push({ x: tg.x, y: tg.y });
    }
  }
  // a far way: by the land's roads, and what of it lies on built tiles through their streets (the road's line ran through the
  // houses of a town until he was 1.2 km from the goal)
  *overLand(line, me, tiles) { const p = yield* this.landNav.plan(line, me), o = {}; if (!p || !tiles) return p; const q = yield* overTiles(this.o.world, tiles, p, o); return o.shut ? null : q; }          // (shut in where he stands: no road)
  // the search goes on for so many ms.  It always ends: with a way, or (none found, or MOST_MS of work without the grids) with none
  search(ms, me = this.heroKm(), tg = this.target) {
    if (!this.job || !tg) return; const t0 = performance.now(), S = this.nav.stats, b0 = S.buildMs; if (this.jobOf !== this.job) { this.jobOf = this.job; this.jobMs = 0; }
    for (let end = null; ;) {
      const r = this.job.next(), t = performance.now(); if (r.done) end = r; else if (this.jobMs + t - t0 - (S.buildMs - b0) > MOST_MS) end = { value: null };
      if (end) { this.job = this.jobOf = null; this.planMs = S.lastMs; this.route = end.value || [{ x: me.x, y: me.y }, { x: tg.x, y: tg.y }]; this.routeOk = !!end.value; this.again = 0; break; }          // no way found: straight
      if (t - t0 > ms) break;
    }
    this.jobMs += performance.now() - t0 - (S.buildMs - b0);
  }
  // the grid of the nearest loaded tile that has none yet, one slice; is there more to do?  (Made ahead, before there is a goal:
  // a town tile is half a second's work, at 3 ms a picture the line came ten seconds late.)
  ahead() {
    const me = this.heroKm(); let best = null, least = 1.2; for (const e of this.o.world.tiles.values()) { if (!e.collider || (this.o.world.land && !e.cleared) || this.nav.grid(e).done) continue; const d = Math.hypot(e.tile.x + 0.5 - me.x, e.tile.y + 0.5 - me.y); if (d < least) { least = d; best = e; } }
    if (best) this.nav.make(this.nav.grid(best), best); return !!best;
  }
  // time to spare?  The last picture came in time (30 a second), nobody fights him or looks for him, he does not ride or drive,
  // and no piece of the land is coming in or being cleared
  calm() {
    const o = this.o, g = this.game(), mt = g && g.c && g.c.heroControls && g.c.heroControls.mount;
    return this.gapMs < 36 && !this.foes.length && !(mt && (mt.riding || mt.driving)) && !(g && g.sys && g.sys.vehicle) && !(o.streaming && o.streaming()) && !(o.world.land && [...o.world.tiles.values()].some((e) => e.collider && !e.cleared));
  }
  // between two pictures, when there is time to spare: the search and the grids go on there too
  idle() {
    if (this.idleOn || typeof requestIdleCallback !== 'function' || !this.calm()) return; this.idleOn = true;
    requestIdleCallback((dl) => { this.idleOn = false; if (!this.calm()) return; const ms = Math.min(12, dl.timeRemaining() - 1); if (ms <= 0.7) return; const t0 = performance.now();
      if (this.job) this.search(ms); let more = !!this.job; while (!this.job && performance.now() - t0 < ms) if (!(more = this.ahead())) break; if (more) this.idle(); });
  }
  routeLengthM() { const r = this.route; if (!r) return 0; let s = 0; for (let i = 1; i < r.length; i++) s += Math.hypot(r[i].x - r[i - 1].x, r[i].y - r[i - 1].y); return s * 1000; }

  // foes and the watch, a few times a second (systems.foes() looks at the mission's objectives)
  updateFoes(now) {
    if (now - this.foesT < 300) return; this.foesT = now; this.foes.length = 0;
    const g = this.game(); if (!g) return;
    try {
      if (g.sys && g.sys.foes) for (const n of g.sys.foes()) if (n.pos && n.obj && !n.gone) { const k = g.f0ToKm(n.pos); this.foes.push({ x: k.x, y: k.y, kind: 'enemy' }); }
      const guards = g.heat && typeof g.heat.guards === 'function' ? g.heat.guards() : null;
      if (guards) for (const n of guards) {
        const p = n && (n.pos || (n.n && n.n.pos)); if (!p || n.gone || n.dead) continue;
        const k = g.f0ToKm(p); this.foes.push({ x: k.x, y: k.y, kind: 'guard' });
      }
    } catch { /* a mission between states */ }
  }

  draw(now = performance.now()) {
    const t0 = this.picture();
    const o = this.o, ctx = this.ctx, W = this.cv.width, c = W / 2, rim = c - 4;
    const me = this.heroKm();
    // speed from the hero's own steps (on foot, horse or chariot alike), smoothed; the radar looks farther when fast
    let dt = 0;
    if (this.last) { dt = (now - this.last.t) / 1000; if (dt > 0.02) { const v = Math.hypot(me.x - this.last.x, me.y - this.last.y) * 1000 / dt; this.speed += (Math.min(v, 40) - this.speed) * Math.min(1, dt * 2.5); this.last = { x: me.x, y: me.y, t: now }; } else dt = 0; }
    else this.last = { x: me.x, y: me.y, t: now };
    const want = R_WALK + (R_FAST - R_WALK) * THREE.MathUtils.smoothstep(this.speed, 6, 14);
    this.R += (want - this.R) * Math.min(1, dt * 1.6);
    const k = rim / this.R;                        // pixels a metre
    // up = where the camera looks
    o.camera.getWorldDirection(this._dir);
    if (Math.hypot(this._dir.x, this._dir.z) > 1e-3) this.heading = Math.atan2(this._dir.x, -this._dir.z);
    const th = this.heading, cs = Math.cos(th), sn = Math.sin(th);
    const mx = me.x * 1000, my = me.y * 1000;
    // km -> canvas pixels, turned with the camera
    const S = (xKm, yKm, out) => { const u = (xKm * 1000 - mx) * k, v = -(yKm * 1000 - my) * k; out[0] = c + u * cs + v * sn; out[1] = c - u * sn + v * cs; return out; };
    const q = this._q || (this._q = [0, 0]);
    this.pump(now, o.phone ? 3 : 5); if (this.job || (this.warmT = (this.warmT || 0) + 1) % 30 === 0) this.idle();
    this.updateFoes(now);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, W);
    ctx.save();
    ctx.beginPath(); ctx.arc(c, c, rim, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#9c8d62'; ctx.fillRect(0, 0, W, W);              // land off the built tiles
    if (this.painter.pump(o.phone ? 2 : 4, me)) this.painter.idle(me);        // and on in the idle time
    // the built tiles' painted maps, turned
    ctx.save(); ctx.translate(c, c); ctx.rotate(-th); ctx.scale(k, k);
    ctx.imageSmoothingEnabled = true;
    const reach = this.R * 1.5;
    const ml = mapLand(); if (ml) ml.drawRadar(ctx, mx, my, reach);          // the land round the tiles (src/ui/mapland.js)
    for (const e of o.world.tiles.values()) {
      const t = e.tile; const x = t.x * 1000 - mx, y = -((t.y + 1) * 1000 - my);
      if (x > reach || y > reach || x + 1000 < -reach || y + 1000 < -reach) continue;
      const im = this.painter.get(t.id);
      if (im) ctx.drawImage(im, x, y, 1000, 1000);
    }
    ctx.restore();
    // a soft dark rim, so the blips and the line read over any ground
    const vg = this._vg || (this._vg = (() => { const gr = ctx.createRadialGradient(c, c, rim * 0.55, c, c, rim); gr.addColorStop(0, 'rgba(20,14,8,0)'); gr.addColorStop(1, 'rgba(20,14,8,0.32)'); return gr; })());
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, W);
    const g = this.game();
    // the watch's search area: red and saffron by turns, like the lamps of the night watch
    const h = this.heatKm();
    // the hot places (doc 18 HUD6, heat_eyes.js): where a crime was seen, watched till dawn: a dashed, hatched ring
    const hot = g && g.heat && typeof g.heat.hotKm === 'function' ? g.heat.hotKm() : null;
    if (hot) for (const p of hot) {
      S(p.x, p.y, q); const r = p.r * 1000 * k; if (Math.hypot(q[0] - c, q[1] - c) > rim + r) continue;
      ctx.save(); ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(243,156,31,0.14)'; ctx.fill(); ctx.clip();
      ctx.strokeStyle = 'rgba(160,70,20,0.35)'; ctx.lineWidth = 2; ctx.beginPath();
      for (let x = -r; x < r; x += 9) { ctx.moveTo(q[0] + x, q[1] - r); ctx.lineTo(q[0] + x + 2 * r, q[1] + r); }
      ctx.stroke(); ctx.restore();
      ctx.setLineDash([8, 6]); ctx.strokeStyle = '#f39c1f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
    if (h) {
      S(h.x, h.y, q); const r = h.r * 1000 * k; const on = access.calm || Math.floor(now / 420) % 2 === 0;
      ctx.fillStyle = on ? 'rgba(214,48,36,0.30)' : 'rgba(243,156,31,0.30)'; ctx.strokeStyle = on ? '#d63024' : '#f39c1f'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // watchers and where they look during a stealth part
    if (g && g.stealthWatchers) {
      for (const w of g.stealthWatchers().keys()) {
        const p = g.f0ToKm(w.pos); S(p.x, p.y, q);
        ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(Math.PI - w.yaw - th);
        ctx.fillStyle = w.meter > 0 ? 'rgba(230,60,40,0.35)' : 'rgba(240,220,160,0.18)';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 45 * k, -Math.PI / 2 - 1.05, -Math.PI / 2 + 1.05); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e04a2f'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
    }
    // the GPS line (Settings > Guide: Path only; guidance.js)
    const rt = this.route;
    if (rt && rt.length >= 2 && showsRoute()) {
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath(); for (let i = 0; i < rt.length; i++) { S(rt[i].x, rt[i].y, q); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }
      // no way found (doc 21 N2): a dashed line, not a road through the walls
      ctx.setLineDash(this.routeOk ? [] : [16, 12]);
      ctx.strokeStyle = 'rgba(27,20,13,0.75)'; ctx.lineWidth = 11; ctx.stroke();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 6.5; ctx.stroke();
      ctx.setLineDash([]);
    }
    // foes and the watch: red dots (only those in view)
    for (const f of this.foes) { S(f.x, f.y, q); if (Math.hypot(q[0] - c, q[1] - c) < rim - 4) drawBlip(ctx, f.kind, q[0], q[1], 1, f, now); }
    ctx.restore();
    // the rim and the north mark on it
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(27,20,13,0.9)'; ctx.beginPath(); ctx.arc(c, c, rim - 1, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2.5; ctx.strokeStyle = h ? (!access.calm && Math.floor(now / 420) % 2 ? '#f39c1f' : '#d63024') : 'rgba(224,173,79,0.9)'; ctx.beginPath(); ctx.arc(c, c, rim - 3, 0, Math.PI * 2); ctx.stroke();
    const nx = c - Math.sin(th) * (rim - 18), ny = c - Math.cos(th) * (rim - 18);
    ctx.fillStyle = DARK; ctx.beginPath(); ctx.arc(nx, ny, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e0ad4f'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#f4ead6'; ctx.font = 'bold 21px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('N', nx, ny + 1);
    ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
    // the blips, upright; the ones that matter held on the rim with an arrow when far
    const edge = rim - 16;
    const blips = g && g.hud ? g.hud.blips.values() : (o.waypoint && o.waypoint() ? [{ kind: 'waypoint', pos: o.waypoint() }] : []);
    for (const b of blips) {
      let p = g ? g.blipPos(b) : b.pos; if (!p) continue;
      const spec = blipSpec(b.kind);
      // Clues mode (guidance.js): a rough circle round the place, not a pin, until the hero is close; on the rim its arrow
      const ca = clueArea(b.kind, p, me); if (ca) p = ca;
      S(p.x, p.y, q); let dx = q[0] - c, dy = q[1] - c; const d = Math.hypot(dx, dy);
      if (ca && d < edge + ca.r * 1000 * k) {
        ctx.save(); ctx.beginPath(); ctx.arc(c, c, rim - 2, 0, Math.PI * 2); ctx.clip();
        drawClueArea(ctx, q[0], q[1], ca.r * 1000 * k, 4); ctx.restore(); continue;
      }
      // a rumour: its rough circle on the land while any of it is in view (clipped to the radar), else on the rim
      if (b.kind === 'rumour' && b.area > 0 && d < edge + b.area * k) {
        ctx.save(); ctx.beginPath(); ctx.arc(c, c, rim - 2, 0, Math.PI * 2); ctx.clip();
        drawRumourArea(ctx, q[0], q[1], b.area * k, null, (p.x * 1000) % 7, 30, 7); ctx.restore(); continue;
      }
      const out = d > edge;
      if (out && !spec.edge) continue;
      if (!out && b.kind === 'objective' && b.radius > 0) { ctx.fillStyle = 'rgba(255,214,64,0.25)'; ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(6, b.radius * k), 0, Math.PI * 2); ctx.fill(); }
      if (out) {
        dx *= edge / d; dy *= edge / d;
        const a = Math.atan2(dy, dx);
        ctx.save(); ctx.translate(c + dx, c + dy); ctx.rotate(a);
        ctx.fillStyle = b.color === 'red' ? '#e04a2f' : b.shape ? b.color : spec.color; ctx.strokeStyle = DARK; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(spec.size + 11, 0); ctx.lineTo(spec.size + 2, -6.5); ctx.lineTo(spec.size + 2, 6.5); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
        drawBlip(ctx, b.kind, c + dx, c + dy, 0.85, b, now);
      } else drawBlip(ctx, b.kind, q[0], q[1], 1, b, now);
    }
    // "No road": the GPS found no way there (the dashed line is only the direction)
    if (rt && rt.length >= 2 && showsRoute() && !this.routeOk && !this.job) {
      const L = (document.documentElement.lang || '').startsWith('hi') ? 'कोई मार्ग नहीं' : 'No road';
      ctx.font = 'bold 20px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 5; ctx.strokeStyle = DARK; ctx.strokeText(L, c, W - 34); ctx.fillStyle = GOLD; ctx.fillText(L, c, W - 34);
      ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
    }
    // the hero: the arrow turned by where he faces against the camera
    const face = Math.PI - o.state.yaw;
    ctx.save(); ctx.translate(c, c); ctx.rotate(face - th);
    ctx.fillStyle = '#ffd36e'; ctx.strokeStyle = DARK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(10, 11); ctx.lineTo(0, 5.5); ctx.lineTo(-10, 11); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
    const ms = performance.now() - t0; this.drawMs.push(ms); if (this.drawMs.length > 60) this.drawMs.shift();
  }

  // the test hooks (window.__preview.radar)
  testApi(extra = {}) {
    const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
    return {
      state: () => {
        const me = this.heroKm(); const tg = this.target;
        return { heading: this.heading, R: this.R, speed: this.speed, target: tg, hero: me, route: this.route ? this.route.map((p) => ({ x: p.x, y: p.y })) : null, routeOk: !!this.routeOk,
          routeM: this.routeLengthM(), straightM: tg ? Math.hypot(tg.x - me.x, tg.y - me.y) * 1000 : 0, planning: !!this.job, doing: !this.job ? null : this.nav.making ? `the grid of ${this.nav.making}` : 'looking', jobMs: Math.round(this.jobMs), planMs: this.planMs, drawMs: avg(this.drawMs), drawMax: this.drawMs.length ? Math.max(...this.drawMs) : 0,
          nav: { ...this.nav.stats, grids: this.nav.grids.size }, heat: this.heatKm(), foes: this.foes.length, planAt: { ...this.planAt } };
      },
      blockedKm: (x, y) => this.nav.blockedKm(x, y),
      // does the line between two km points, 1 m (and 1.6 m) over the ground, cross a tile collider?  how many times
      segmentHits: (a, b) => {
        const w = this.o.world, ray = this._ray || (this._ray = new THREE.Raycaster());
        const cols = [...w.tiles.values()].map((e) => e.collider).filter(Boolean); let n = 0;
        for (const hh of [1.0, 1.6]) {
          const pa = w.toLocal(a.x, a.y), pb = w.toLocal(b.x, b.y); pa.y = (w.heightAt(pa, false) ?? 0) + hh; pb.y = (w.heightAt(pb, false) ?? 0) + hh;
          const dir = pb.clone().sub(pa); const len = dir.length(); if (len < 1e-3) continue;
          ray.set(pa, dir.normalize()); ray.far = len; n += ray.intersectObjects(cols, false).length;
        }
        return n;
      },
      // is a km point under a roof or on a wall (a collider over it higher than a step)?
      pointInside: (p) => {
        const w = this.o.world, ray = this._ray || (this._ray = new THREE.Raycaster());
        const cols = [...w.tiles.values()].map((e) => e.collider).filter(Boolean);
        const v = w.toLocal(p.x, p.y); const g = w.heightAt(v, false) ?? 0; v.y = 400;
        ray.set(v, new THREE.Vector3(0, -1, 0)); ray.far = 500;
        const h = ray.intersectObjects(cols, false); return h.length > 0 && h[0].point.y > g + 0.6;
      },
      painter: this.painter.testApi(),
      planNow: (ms = 2000) => { this.pump(performance.now(), ms, true); return !this.job; },
      ...extra,
    };
  }
}
const o_land = (r) => r.o.world && r.o.world.land;
