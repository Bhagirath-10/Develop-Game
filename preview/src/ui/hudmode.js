// The HUD modes (doc 18 HUD1), Settings > HUD, and the small map (doc 27, 9.4), Settings > Small map:
//   Always on (classic): every piece of the HUD stays on screen (as before).
//   Fade (the default): the world is the show.  The bars (prana, bala, dhyana, the horse) show when they change and
//     fade 4 s later; they stay in a fight, while the hero is hurt badly or wanted.  The weapon line and the Dharma
//     wheel show for 4 s when they change.  The round map's own row says: always there (round), the strip in its place (strip), or fade: it shows while he rides, a mission runs, the king's watch wants him,
//     the way to the next mission is on it (Guide: Path), a way mark is set, or after a tap on its corner, and for 6 s after.  The controls, the objective and what he carries stay.
//   The strip (Compass, in the test hooks): in place of the round map a thin strip at the top: the four quarters, the sun, the target of the
//     way (the gold mark) and the story's places near (small marks).
// In first person (Fade, Compass) the info steps aside but for a dot in the middle.  Cutscenes, letters and the map
// hide the HUD as before (controls.js, index.html).  The mode is a class on <body> (settings.js applyCss).
// Cheap: ten times a second, a few class toggles and the strip's dozen marks moved.
import * as THREE from 'three';
import { hmw } from './hudmode_words.js';
import { gpsTarget } from './radar.js';
import { clueArea, showsRoute } from './guidance.js';
import { RoadView } from './road_view.js';

const SHOW_MS = 4000, PEEK_MS = 6000;
const CSS = `
.hm-f { transition: opacity 0.5s; }
.hm-f.hm-off { opacity: 0 !important; pointer-events: none !important; }
#minimap.hm-f { transition: opacity 0.5s; }
.hm-peek { position: fixed; top: var(--rm-t, 10px); right: var(--rm-r, 10px); width: var(--radar, 110px); height: var(--radar, 110px); border: 0; padding: 0; margin: 0; background: transparent; opacity: 0; pointer-events: auto; display: none; touch-action: none; }
body.hero-touch:not(.hc-modal):not(.hc-menu) .hm-peek.on { display: block; }
.hm-strip { position: fixed; top: var(--cmp-t, 62px); left: 50%; width: var(--cmp-w, 300px); height: 26px; margin-left: calc(var(--cmp-w, 300px) / -2); overflow: hidden; display: none; pointer-events: none;
  border-radius: var(--hud-r, 8px); background: linear-gradient(90deg, transparent, var(--hud-bg, rgba(14,11,8,0.6)) 18%, var(--hud-bg, rgba(14,11,8,0.6)) 82%, transparent); box-sizing: border-box; }
body.hm-compass .hm-strip { display: block; }
body.hm-compass #minimap, body.hm-compass .hm-peek { display: none !important; }
body.hc-modal .hm-strip, body:has(#game-ui.cine) .hm-strip, body.ui-on .hm-strip { visibility: hidden; }
.hm-strip i { position: absolute; top: 0; height: 100%; transform: translateX(-50%); display: flex; align-items: center; justify-content: center; font: 600 12px/1 inherit; color: var(--hud-dim, #c9bb9a); font-style: normal; }
.hm-strip i.q { color: var(--hud-ink, #f6eedd); } .hm-strip i.q.n { color: #ff8c73; }
.hm-strip i.t { width: 2px; height: 6px; top: 0; background: rgba(255,244,222,0.45); }
.hm-strip i.sun { width: 12px; height: 12px; top: 7px; border-radius: 50%; background: radial-gradient(circle, #ffe7a0 30%, #f0a83a 70%); box-shadow: 0 0 6px #f0a83a; }
.hm-strip i.go { width: 0; height: 0; top: 2px; border: 7px solid transparent; border-top: 10px solid var(--hud-gold, #e3ad4a); filter: drop-shadow(0 1px 1px #000); }
.hm-strip i.pl { width: 7px; height: 7px; top: 15px; border-radius: 50%; background: #f2c14e; box-shadow: 0 0 0 1px #1b140d; }
.hm-strip i.pl.side { background: #8fc3ff; } .hm-strip i.pl.event { background: #e04a2f; }
.hm-strip b { position: absolute; left: 50%; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--hud-gold, #e3ad4a); opacity: 0.8; }
#hero-ui.hi .hm-strip i { font-size: 13px; }
.hm-dot { position: fixed; left: 50%; top: 50%; width: 4px; height: 4px; margin: -2px 0 0 -2px; border-radius: 50%; background: #fff; box-shadow: 0 0 2px #000; display: none; pointer-events: none; }
body.hm-first .hm-dot { display: block; }
body:has(#game-ui.cine) .hm-dot, body.ui-on .hm-dot { display: none; }
`;
const QUARTERS = [['n', 0], ['e', 90], ['s', 180], ['w', 270]];
const SPAN = 200;                         // degrees seen on the strip
const wrap = (a) => { a = ((a + 180) % 360 + 360) % 360 - 180; return a; };

export class HudMode {
  constructor(ctl) {
    this.c = ctl; this.h = ctl.h;
    if (!document.getElementById('hm-css')) { const st = document.createElement('style'); st.id = 'hm-css'; st.textContent = CSS; document.head.appendChild(st); }
    const root = ctl.root;
    this.peekBtn = document.createElement('button'); this.peekBtn.type = 'button'; this.peekBtn.className = 'hm-peek'; this.peekBtn.dataset.down = ''; this.peekBtn.dataset.hc = 'radar_peek';
    this.peekBtn.setAttribute('aria-label', 'Map');
    this.peekBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.peek(); });
    root.appendChild(this.peekBtn);
    this.cmp = document.createElement('div'); this.cmp.className = 'hm-strip'; root.appendChild(this.cmp);
    this.cmp.innerHTML = '<b></b>';
    this.ticks = []; for (let a = 0; a < 360; a += 45) if (a % 90) { const t = document.createElement('i'); t.className = 't'; this.cmp.appendChild(t); this.ticks.push([t, a]); }
    this.q = QUARTERS.map(([k, a]) => { const e = document.createElement('i'); e.className = 'q ' + k; this.cmp.appendChild(e); return [e, a, k]; });
    this.sunEl = document.createElement('i'); this.sunEl.className = 'sun'; this.cmp.appendChild(this.sunEl);
    this.goEl = document.createElement('i'); this.goEl.className = 'go'; this.cmp.appendChild(this.goEl);
    this.places = [];
    this.dot = document.createElement('i'); this.dot.className = 'hm-dot'; root.appendChild(this.dot);
    this.barsT = -1e9; this.statT = -1e9; this.peekT = -1e9; this.whyT = -1e9; this.vals = null; this.statKey = null;
    this.shown = { radar: true, bars: true, status: true };
    this.lang = null; this._d = new THREE.Vector3();
    this.mm = document.getElementById('minimap'); if (this.mm) this.mm.classList.add('hm-f');
    ctl.bars.classList.add('hm-f'); ctl.wpnLine.classList.add('hm-f');
    this.road = new RoadView(ctl);                            // (while he rides, drives or fights the words go to the top edge)
    if (window.__preview) { window.__preview.hudmode = this.testApi(); window.__preview.road = this.road.testApi(); }
  }
  bars() { return document.body.dataset.hudMode === 'classic' ? 'classic' : 'fade'; }          // the bars and the weapon line: always on, or fading
  radar() { const m = document.body.dataset.radarMode; return m === 'round' || m === 'strip' ? m : 'fade'; }
  mode() { return this.radar() === 'strip' ? 'compass' : this.bars(); }
  peek() { this.peekT = performance.now(); this.c.tick = 0; }
  // the bars, the weapon line and the Dharma wheel just changed: show them (the game calls it too, e.g. a hit)
  ping(what = 'bars') { if (what === 'bars') this.barsT = performance.now(); else this.statT = performance.now(); }

  update(now) {
    this.road.update(now);
    const h = this.h, g = h.game, mode = this.mode(), bars0 = this.bars(), map = this.radar(), bd = document.body.classList;
    if (!bd.contains('hm-' + mode)) { bd.remove('hm-classic', 'hm-fade', 'hm-compass'); bd.add('hm-' + mode); this.c.placeKey = ''; }
    // what changed: the bars' values (a step of 1 % or more), the weapon line, the Dharma
    const v = [h.hp(), h.moves.bala, h.bow.dhyana, h.mount.horse && h.mount.riding ? h.mount.horse.stamina : -1];
    if (this.vals && v.some((x, i) => Math.abs(x - this.vals[i]) >= 1)) this.barsT = now;
    if (!this.vals || v.some((x, i) => Math.abs(x - this.vals[i]) >= 1)) this.vals = v;
    const dh = g && g.hud ? g.hud._dv : null;
    const sk = `${this.c.wpnKey}|${dh}`;
    if (this.statKey !== null && sk !== this.statKey) this.statT = now;
    this.statKey = sk;
    const first = !!(h.view && h.view.first) && bars0 !== 'classic';
    if (bd.contains('hm-first') !== first) bd.toggle('hm-first', first);
    const heat = (g && g.heat && g.heat.level) || 0;
    const fight = h.ctxNow === 'melee' || !!h.melee.lock || !!h.bow.aiming || !!h.bow.focus;
    const riding = !!(h.mount.riding || h.mount.driving);
    const mission = !!(g && g.hud && g.hud.render && g.hud.render.objective);
    let radar = true, bars = true, status = true;
    if (bars0 !== 'classic') {
      bars = now - this.barsT < SHOW_MS || fight || heat > 0 || h.hp() < 40;
      status = now - this.statT < SHOW_MS || fight;
    }
    if (map !== 'round') {
      // (its reason gone, it stays 6 s: it went at the very moment he had read it)
      if (riding || mission || (showsRoute() && !!(g && g.hud && g.hud.nextBox && g.hud.nextBox.classList.contains('on'))) || heat > 0 || !!(g && g.heat && g.heat.wit && g.heat.wit.running()) || !!(h.c.ui && h.c.ui.waypoint)) this.whyT = now;
      radar = map === 'fade' && now - Math.max(this.whyT, this.peekT) < PEEK_MS;
    }
    if (first) { radar = radar && map === 'round'; bars = bars && fight; status = false; }
    // (the tests: the bars' age at the frame that hid them, and at the frame before; a slow computer's frames are seconds apart)
    if (this.shown.bars && !bars) this.hid = { age: now - this.barsT, prev: this.barsAge }; else if (bars) this.hid = null;
    this.barsAge = now - this.barsT;
    this.shown = { radar, bars, status };
    if (this.mm) this.mm.classList.toggle('hm-off', !radar);
    this.c.bars.classList.toggle('hm-off', !bars);
    this.c.wpnLine.classList.toggle('hm-off', !status);
    if (g && g.hud && g.hud.dharmaBox) { const d = g.hud.dharmaBox; if (!d.classList.contains('hm-f')) d.classList.add('hm-f'); d.classList.toggle('hm-off', !status); }
    this.peekBtn.classList.toggle('on', map === 'fade' && !radar && !first);
    if (map === 'strip') this.drawCompass(g);
  }

  // ---- the compass strip: bearings in degrees, 0 north, 90 east; the camera's heading in the middle
  drawCompass(g) {
    const h = this.h, lang = h.lang();
    if (lang !== this.lang) { this.lang = lang; for (const [e, , k] of this.q) e.textContent = hmw(lang, k); }
    h.camera.getWorldDirection(this._d);
    const head = Math.hypot(this._d.x, this._d.z) > 1e-3 ? THREE.MathUtils.radToDeg(Math.atan2(this._d.x, -this._d.z)) : 0;
    const put = (e, deg) => { const r = wrap(deg - head); const on = Math.abs(r) < SPAN / 2 - 4; e.style.display = on ? '' : 'none'; if (on) e.style.left = (50 + (r / SPAN) * 100).toFixed(2) + '%'; };
    for (const [e, a] of this.q) put(e, a);
    for (const [e, a] of this.ticks) put(e, a);
    // the sun (its light's direction; none at night: no mark)
    if (this.sun === undefined) this.sun = (h.c.scene && h.c.scene.getObjectByName('sun')) || null;
    const s = this.sun;
    if (s && s.intensity > 0.2) { const dx = s.position.x - s.target.position.x, dz = s.position.z - s.target.position.z; put(this.sunEl, THREE.MathUtils.radToDeg(Math.atan2(dx, -dz))); } else this.sunEl.style.display = 'none';
    // where the way goes, and the story's places near (givers, side jobs, events), up to four
    const me = h.world && h.world.toWorldKm ? h.world.toWorldKm(h.state.pos) : null;
    const brg = (p) => THREE.MathUtils.radToDeg(Math.atan2(p.x - me.x, p.y - me.y));
    const tg = me && gpsTarget();
    if (tg) put(this.goEl, brg(clueArea(tg.kind, tg, me) || tg)); else this.goEl.style.display = 'none';      // (Clues mode: the circle's middle)
    const pl = [];
    if (me && g && g.hud && g.blipPos) for (const b of g.hud.blips.values()) {
      const kind = b.kind === 'giver' ? 'giver' : b.kind === 'side' ? 'side' : b.kind === 'event' ? 'event' : null; if (!kind) continue;
      let p = null; try { p = g.blipPos(b); } catch { p = null; } if (!p) continue;
      const d = Math.hypot(p.x - me.x, p.y - me.y); if (d > 1.5 || d < 0.008) continue;
      pl.push({ kind, deg: brg(clueArea(b.kind, p, me) || p), d }); if (pl.length >= 8) break;
    }
    pl.sort((a, b) => a.d - b.d); pl.length = Math.min(pl.length, 4);
    while (this.places.length < pl.length) { const e = document.createElement('i'); this.cmp.appendChild(e); this.places.push(e); }
    this.places.forEach((e, i) => { const p = pl[i]; if (!p) { e.style.display = 'none'; return; } e.className = 'pl ' + p.kind; put(e, p.deg); });
  }

  testApi() {
    return {
      mode: () => this.mode(), map: () => this.radar(), shown: () => ({ ...this.shown }), peek: () => this.peek(),
      since: () => ({ bars: performance.now() - this.barsT, status: performance.now() - this.statT }),
      hid: () => (this.hid ? { ...this.hid } : null),
      compass: () => ({ on: getComputedStyle(this.cmp).display !== 'none', marks: [...this.cmp.querySelectorAll('i')].filter((e) => e.style.display !== 'none').map((e) => e.className + (e.textContent ? ':' + e.textContent : '')) }),
    };
  }
}
