// The houses of a town come in round him.  A town's walls are loaded a while after its ground (a few seconds on a phone, more
// on a slow one), and one who drives on fast stands where a yard will be: chapter 4's mule car stood between four walls, "No
// road", and the mission was over.  So, once the walls of the piece he is on have come in: can he walk out of here (felt as the
// ways are, ways_tile.js; with a horse or a team: is it open ground)?  If not, he is set on the nearest open ground in a short
// dark.  Only then, never in a yard he went into himself.
import * as THREE from 'three';
import { CELL } from './nav.js';
import { parkAt } from './set_down.js';
import { darken } from './dark.js';

export const FAR_M = 45;                  // (so far beside() looks)
export class WalledIn {
  constructor(g) { this.g = g; this.key = null; this.job = null; this.to = null; this.counts = { asked: 0, moved: 0 }; }
  update() {
    const g = this.g, sys = g.sys, T = sys && sys.ways && sys.ways.planner && sys.ways.planner.tiles; if (!T || !g.world.m || !g.world.m.tiles) return;
    if (this.to) { if (!sys.dark || sys.dark.t > 0.3) { const { at, yaw } = this.to; this.to = null; this.counts.moved++; this.move(at, yaw); } return; }
    const k = g.f0ToKm(g.heroF0()), key = Math.floor(k.x) + ',' + Math.floor(k.y), e = g.world.tileAt(k.x, k.y);
    if (this.old && !e) { this.oldPlace(k); return; } this.old = false;
    if (!(e && e.collider)) { this.key = g.world.m.tiles.some((t) => t.x === Math.floor(k.x) && t.y === Math.floor(k.y)) ? key : null; this.late = this.key; this.job = null; return; }
    if (this.late === key) { this.late = null; const h = g.heroF0(); if (g.floorNew) g.floorNew(h); const y = g.ground(h); if (y !== null && y - h.y > 0.1) sys.putHero(g.onGround(h), g.state.yaw); }          // (the piece that came in is higher than the far land he stood on)
    if (sys.dark) { this.key = this.job = null; return; }          // (a mission or a cut road has put him here: it looks for his ground itself, and one who is locked in stays)
    if (this.key === null) return; if (this.key !== key) { this.key = this.job = null; return; }
    if (g.cine || (sys.cuts && sys.cuts[0] && sys.cuts[0].fade != null) || g.clearingNear(g.heroF0(), 25)) { this.job = null; return; }          // (put somewhere else just now, or houses still go)
    if (!this.job || Math.hypot(k.x - this.at.x, k.y - this.at.y) > 0.004) { this.at = k; this.job = this.look(T, e, k); }
    const t0 = performance.now(); let r; do r = this.job.next(); while (!r.done && performance.now() - t0 < 1.5); if (!r.done) return;
    this.key = this.job = null; this.counts.asked++; const q = r.value; if (!q) return;
    const m = g.c.heroControls && g.c.heroControls.mount, body = m && m.driving ? 'team' : m && m.riding ? 'horse' : 'foot', p = g.kmToF0(q), fit = parkAt(g, p, g.state.yaw, body);
    this.to = { at: g.onGround(fit ? fit.at : p), yaw: fit ? fit.yaw : g.state.yaw }; sys.dark = { t: 0, at: performance.now(), km: null, snap: false }; darken(g, 'road', true);
    g.hub.log(`the town came in round him and shut him in at ${k.x.toFixed(4)},${k.y.toFixed(4)}: set on open ground at ${q.x.toFixed(4)},${q.y.toFixed(4)}`);
  }
  // the dark ended before his piece of the map was in (systems.js): it is looked at when it comes, or now if it came in that moment
  watch() { const k = this.g.f0ToKm(this.g.heroF0()); this.late = this.key = Math.floor(k.x) + ',' + Math.floor(k.y); this.job = null; }
  // asked once more though the houses stand already: a save of free play is open (session.js).  It may be older than the
  // town: where he stood there is a house now (the old place of the house of lac)
  ask() { const k = this.g.f0ToKm(this.g.heroF0()); this.key = Math.floor(k.x) + ',' + Math.floor(k.y); this.job = null; this.old = true; }
  // the same on the open land (land/towns.js; its houses have no yards): the far towns stand where a save knew a meadow.
  // Once they are there: is he in a house, or against its wall?
  oldPlace(k) {
    const g = this.g, L = g.world.land; if (!L || !L.towns || !L.towns.there) { this.old = false; return; }
    if (g.sys.dark || g.cine || !L.towns.there(k)) return; this.old = false; this.counts.asked++;
    const h = g.heroF0(), p = g.free(h, 40, 0.8); if (Math.hypot(p.x - h.x, p.z - h.z) < 0.5) return;
    const m = g.c.heroControls && g.c.heroControls.mount, fit = parkAt(g, p, g.state.yaw, m && m.driving ? 'team' : m && m.riding ? 'horse' : 'foot');
    this.to = { at: g.onGround(fit ? fit.at : p), yaw: fit ? fit.yaw : g.state.yaw }; g.sys.dark = { t: 0, at: performance.now(), km: null, snap: false }; darken(g, 'road', true);
    g.hub.log(`a town stands now at ${k.x.toFixed(4)},${k.y.toFixed(4)}: he is set on open ground beside it`);
  }
  // his horse or his team goes with him (putHero), and who follows him or is escorted
  move(at, yaw) {
    const g = this.g, sys = g.sys, was = g.heroF0(), with_ = [...g.npcs.values(), ...g.props.values()].filter((n) => !n.gone && !n.dead && n.pos && (n.escort || n.task === 'follow_player') && Math.hypot(n.pos.x - was.x, n.pos.z - was.z) < 40);
    const s = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), b = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)); sys.putHero(at, yaw, s);
    with_.forEach((n, i) => sys.moveThing(n, sys.ways.beside(at, at.clone().addScaledVector(b, 3 + 1.6 * Math.floor(i / 2)).addScaledVector(s, (i % 2 ? 1 : -1) * 1.8))));
  }
  // the open spot he is to be set on, or null: he can go
  *look(T, e, k) {
    const N = T.nav, grid = N.grid(e); while (N.make(grid, e)) yield; N.fresh();
    const m = this.g.c.heroControls && this.g.c.heroControls.mount;
    if (m && (m.driving || m.riding)) { if (T.wide(Math.floor(k.x * 1000 / CELL), Math.floor(k.y * 1000 / CELL), new Map())) return null; const q = T.beside(k); if (q && Math.hypot(q.x - k.x, q.y - k.y) < 0.006 && T.open(k, q)) return null; return q; }          // (close to a house in the street: he can go)
    if ((yield* T.exit(k)) || (yield* T.exit(k, null, 0.5))) return null;
    return T.beside(k);
  }
}
