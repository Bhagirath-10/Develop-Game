// The houses of a town come in round him.  A town's walls are loaded a while after its ground (a few seconds on a phone, more
// on a slow one), and one who drives on fast stands where a yard will be: chapter 4's mule car stood between four walls, "No
// road", and the mission was over.  So, once the walls of the piece he is on have come in: can he walk out of here (felt as the
// ways are, ways_tile.js; with a horse or a team: is it open ground)?  If not, he is set on the nearest open ground in a short
// dark.  Only then, never in a yard he went into himself.
import * as THREE from 'three';
import { CELL } from './nav.js';
import { parkAt } from './set_down.js';

export const FAR_M = 45;                  // (so far beside() looks)
export class WalledIn {
  constructor(g) { this.g = g; this.key = null; this.job = null; this.to = null; this.counts = { asked: 0, moved: 0 }; this.trace = []; }
  note(what, k = this.g.f0ToKm(this.g.heroF0())) { const l = `${what} at ${k.x.toFixed(4)},${k.y.toFixed(4)}`; if (this.trace[this.trace.length - 1] !== l) this.trace.push(l); this.trace.splice(0, this.trace.length - 16); }          // (for the tests: what was asked, where, and what came of it)
  update() {
    const g = this.g, sys = g.sys, T = sys && sys.ways && sys.ways.planner && sys.ways.planner.tiles; if (!T || !g.world.m || !g.world.m.tiles) return;
    if (this.to) { if (!sys.dark || sys.dark.t > 0.3) { const { at, yaw } = this.to; this.to = null; this.counts.moved++; this.move(at, yaw); } return; }
    const k = g.f0ToKm(g.heroF0()), key = Math.floor(k.x) + ',' + Math.floor(k.y), e = g.world.tileAt(k.x, k.y);
    if (!(e && e.collider)) { this.key = g.world.m.tiles.some((t) => t.x === Math.floor(k.x) && t.y === Math.floor(k.y)) ? key : null; this.job = null; return; }
    // (a mission or a cut road has put him here: it looks for his ground itself, and one who is locked in stays.  A save that is
    // opened is another thing: a mission in it sets him down in the dark too, and the question was lost with it)
    if (sys.dark) { this.job = null; if (!this.asked) this.key = null; else { this.note('in the dark, asked after it'); this.key = key; } return; }
    if (this.key === null) return; if (this.key !== key) { if (this.asked) this.note('on another piece now'); this.key = this.job = null; this.asked = false; return; }
    if (g.cine || (sys.cuts && sys.cuts[0] && sys.cuts[0].fade != null) || g.clearingNear(g.heroF0(), 25)) { this.job = null; return; }          // (put somewhere else just now, or houses still go)
    if (!this.job || Math.hypot(k.x - this.at.x, k.y - this.at.y) > 0.004) { this.at = k; this.job = this.look(T, e, k); this.work = { ms: 0, frames: 0, since: performance.now() }; }
    // (a share of the time that goes by, not of the frames: the first answer in a town is half a second of work, and at 1.5 ms a
    // frame he stood in the corner for 12 s and more.  For a save just opened a bigger share: he is shut in now)
    const t0 = performance.now(), ms = Math.min(this.asked ? 12 : 6, Math.max(1.5, (this.asked ? 4 : 1.5) * (t0 - (this.last || t0)) / 16)), W = this.work; this.last = t0;
    let r; do r = this.job.next(); while (!r.done && performance.now() - t0 < ms); W.ms += performance.now() - t0; W.frames++; if (!r.done) return; this.last = 0;
    this.key = this.job = null; this.asked = false; this.counts.asked++; const q = r.value; this.note(`${q ? 'shut in' : `stays (${this.why})`}, ${Math.round(W.ms)} ms in ${W.frames} frames, ${((performance.now() - W.since) / 1000).toFixed(1)} s`); if (!q) return;
    const m = g.c.heroControls && g.c.heroControls.mount, body = m && m.driving ? 'team' : m && m.riding ? 'horse' : 'foot', p = g.kmToF0(q), fit = parkAt(g, p, g.state.yaw, body);
    this.to = { at: g.onGround(fit ? fit.at : p), yaw: fit ? fit.yaw : g.state.yaw }; sys.dark = { t: 0, at: performance.now(), km: null, snap: false }; if (g.fadeEl) g.fadeEl.classList.add('on');
    g.hub.log(`the town came in round him and shut him in at ${k.x.toFixed(4)},${k.y.toFixed(4)}: set on open ground at ${q.x.toFixed(4)},${q.y.toFixed(4)}`);
  }
  // asked once more though the houses stand already: a save is open (session.js).  It may be older than the town: where he
  // stood there is a house now (the old place of the house of lac).  In a mission he stays if a place of it is in there with him
  ask() { this.note('asked'); const k = this.g.f0ToKm(this.g.heroF0()); this.key = Math.floor(k.x) + ',' + Math.floor(k.y); this.job = null; this.asked = true; }
  // the places of his mission up to 60 m from him (km): of all its stages, for a room it locks him in is one of them, and
  // the people and things of its open goals
  goals(k) {
    const g = this.g, sys = g.sys, c = g.runner && g.runner.ctx, ids = new Set(), out = []; if (!c) return out;
    for (const s of c.def.stages || []) { for (const a of s.on_enter || []) ids.add(a.location); for (const o of s.objectives || []) { ids.add(o.location); ids.add(o.params && o.params.start_at); if (/^loc_/.test(o.target || '')) ids.add(o.target); } }
    for (const id of ids) { const at = id && c.resolveLocation(id); if (at) out.push(at); }
    for (const o of c.runner.tracker.active) if (o.state === 'active' && o.def.target) for (const x of sys.entities(o.def.target)) if (x.pos && !x.escort && x.task !== 'follow_player') out.push(g.f0ToKm(x.pos));
    return out.filter((q) => Math.hypot(q.x - k.x, q.y - k.y) < 0.06);
  }
  // does he come within 3 m of one of these places without going out: the closed piece he is in, felt a metre at a time
  *inHere(T, k, goals) {
    if (!goals.length) return false;
    const at = (i, j) => ({ x: k.x + i / 1000, y: k.y + j / 1000 }), seen = new Set(['0,0']), q = [[0, 0]]; let n = 0;
    while (q.length && n < 4000) { const [i, j] = q.pop(), p = at(i, j); if (goals.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < 0.003 && T.open(p, o))) return true; if (++n % 40 === 0) yield;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, id = u + ',' + v; if (Math.hypot(u, v) > 60 || seen.has(id) || !T.open(p, at(u, v))) continue; seen.add(id); q.push([u, v]); } }
    return false;
  }
  // his horse or his team goes with him (putHero), and who follows him or is escorted
  move(at, yaw) {
    const g = this.g, sys = g.sys, was = g.heroF0(), with_ = [...g.npcs.values(), ...g.props.values()].filter((n) => !n.gone && !n.dead && n.pos && (n.escort || n.task === 'follow_player') && Math.hypot(n.pos.x - was.x, n.pos.z - was.z) < 40);
    const s = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), b = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)); sys.putHero(at, yaw, s);
    with_.forEach((n, i) => sys.moveThing(n, sys.ways.beside(at, at.clone().addScaledVector(b, 3 + 1.6 * Math.floor(i / 2)).addScaledVector(s, (i % 2 ? 1 : -1) * 1.8))));
  }
  // the open spot he is to be set on, or null: he can go
  *look(T, e, k) {
    this.why = 'he can go';
    const N = T.nav, grid = N.grid(e); while (N.make(grid, e)) yield; N.fresh();
    const m = this.g.c.heroControls && this.g.c.heroControls.mount;
    if (m && (m.driving || m.riding)) { if (T.wide(Math.floor(k.x * 1000 / CELL), Math.floor(k.y * 1000 / CELL), new Map())) return null; const q = T.beside(k); if (q && Math.hypot(q.x - k.x, q.y - k.y) < 0.006 && T.open(k, q)) return null; return q; }          // (close to a house in the street: he can go)
    if ((yield* T.exit(k)) || (yield* T.exit(k, null, 0.5))) return null;
    if (this.asked && (yield* this.inHere(T, k, this.goals(k)))) { this.why = 'a place of his mission is in there with him'; return null; }
    return T.beside(k);
  }
}
