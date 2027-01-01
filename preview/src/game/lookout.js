// A place looked at from above (a collect goal with params.observe: one place for each mark, params.hold_focus_s: how long,
// params.observe_to: what lies behind it in the picture, a hill behind its path; else it is seen from the side he stands on).
// "Learn the city from above" gave four marks on a bare slope: the city lies half a kilometre off, and a phone draws its
// houses only from 260 m.  So each mark is an eye: a dark moment, the place itself from over its roofs with its name, and
// he is back on the hill.  The land's ground and houses are made round the camera meanwhile (main.js), and the picture
// shows only when they stand; do they not come in WAIT seconds, only the name is said. The hard rule: whatever happens,
// it is over MOST seconds after it began, and the mark counts.  All of the story stands still
// (game.js step), no blow counts (player/hero.js), a tap or any key ends the look, and he and his view are put back
// exactly as they were.  The mark counts at the end: closed in the middle, it is simply still there.
import * as THREE from 'three';
import { access } from '../ui/access.js';
import { darken } from './dark.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), DARK = 0.4, WAIT = 3, MOST = 6;

export class Lookout {
  constructor(sys) {
    this.sys = sys; this.on = null; const w = Number(sys.g && sys.g.params && sys.g.params.get('lookwait')) || 0; this.wait_s = w || WAIT; this.most_s = w ? w + MOST : MOST; this.seen = 0; this.missed = 0;          // (?lookwait=30: only for pictures on a slow test machine)
    if (typeof window !== 'undefined') window.addEventListener('pointerdown', (e) => { if (!(e.target && e.target.closest && e.target.closest('button, .ui-pausebtn'))) this.tap(); }, true);
  }
  // place: a place's id; done: what follows (the mark counts)
  // (place may also be { km }, a spot without a name: the look of a mission at a person or thing far off, mission_cues.js)
  show(place, seconds, done, behind = null, m = 0) {
    const g = this.sys.g, km = place && place.km ? place.km : g.location(place), s = g.state; if (!km || this.on || g.cine) { done(); return; }
    const at = g.kmToF0(km), b = behind && g.location(behind), to = (b ? at.clone().sub(g.kmToF0(b)) : g.heroF0().sub(at)).setY(0); if (to.length() < 1) to.set(0, 0, 1); to.normalize();
    this.on = { place, km, at, to, eye: null, done, t: 0, hold: Math.max(2.5, Number(seconds) || 0), all: 0, m: Number(m) || 62, phase: 'dark', ready: false, ctx: g.runner.ctx, last: performance.now(), hero: g.heroF0(), yaw: s.camYaw, pitch: s.camPitch, dist: s.camDist };
    s.speed = 0; this.dark(true);
  }
  tap() { const o = this.on; if (!o || o.phase !== 'look' || o.t < 0.3) return false; o.phase = 'leave'; o.t = 0; this.dark(true); return true; }
  key(e) { if (!this.on || e.code === 'Escape' || e.code === 'KeyP') return false; this.tap(); return true; }
  dark(on) { darken(this.sys.g, 'view', on); }
  // the ground round km is there (its houses come one town a quarter of a second)
  wait(km, s) { const o = this.on, land = this.sys.g.world.land; o.ready = false; o.t = 0; Promise.resolve(land && land.ready ? land.ready(km, s * 1000) : null).catch(() => {}).then(() => { o.ready = true; }); }
  there(km) { const L = this.sys.g.world.land; return this.on.ready && (!L || !L.towns || L.towns.there(km)); }
  // from over the roofs towards the place, from the side he stands on; it glides a little nearer (less motion: it stands)
  camera() {
    const o = this.on, g = this.sys.g; if (!o || !['there', 'look', 'leave'].includes(o.phase)) return null;
    const ground = (p) => g.ground(p) ?? 0; if (!o.eye || o.phase === 'there') { o.eye = o.at.clone(); o.eye.y = ground(o.at) + 2; }
    const k = access.calm ? 0.5 : o.phase === 'look' ? Math.min(1, o.t / o.hold) : o.phase === 'leave' ? 1 : 0, p = o.at.clone().addScaledVector(o.to, o.m * (1 - 0.22 * k)).addScaledVector(V(o.to.z, 0, -o.to.x), o.m * (0.42 - 0.32 * k));
    p.y = Math.max(o.eye.y + o.m * (0.55 - 0.08 * k), ground(p) + Math.min(12, o.m * 0.3)); return { pos: g.sceneOf(p), look: g.sceneOf(o.eye) };
  }
  // where he stood, and how the camera looked: a tap that ends the look also turns the view a little
  still() { const o = this.on, g = this.sys.g, s = g.state; if (!g.sys.vehicle) s.pos.copy(g.sceneOf(o.hero)); s.speed = 0; s.camYaw = o.yaw; s.camPitch = o.pitch; s.camDist = o.dist; }
  // (the seconds of the clock or of the story, whichever run faster: a slow phone draws few pictures, and the robot plays a
  // minute of the story in one: 900 s of it went by in six of the clock, and it said that he was stuck.  With ?lookwait only the clock's)
  update(gdt = 0) {
    const o = this.on, g = this.sys.g; if (!o) return; const now = performance.now(), real = Math.min(1, (now - o.last) / 1000), dt = this.most_s > MOST ? real : Math.max(real, gdt), ap = g.autopilot; if (this.most_s > MOST && ap && ap.on) ap.progressT = ap.simT; o.t += dt; o.all += dt; o.last = now;
    if (o.ctx !== g.runner.ctx) { this.end(); return; }
    try { this.go(o, g); } catch (e) { g.hub.log('lookout: ' + (e && e.message)); o.all = Infinity; }
    if (this.on === o && o.all > this.most_s) { const d = o.done; this.end(); d(); }
  }
  go(o, g) {
    this.still();
    if (o.phase === 'dark' && o.t > DARK) { o.phase = 'there'; g.hud.letterboxOn(true); g.camOverride = () => { try { return this.camera(); } catch { return null; } }; this.wait(o.km, this.wait_s); }
    else if (o.phase === 'there') {
      if (o.ready && !o.sets) { o.sets = true; if (g.places && g.places.ensure) g.places.ensure(o.km, 170); return; }          // (what the story built there: the prison, the drums; on the ground that is there now)
      const ok = o.sets && o.t > 0.6 && this.there(o.km); if (!ok && o.t < this.wait_s - DARK) return;
      const L = g.locs.get(o.place); if (L) g.hud.toast(g.text(L.name), o.hold); o.t = 0;
      if (ok) { o.phase = 'look'; o.hold = Math.min(o.hold, this.most_s - o.all - DARK - 0.4); this.dark(false); this.seen++; } else { this.missed++; o.phase = 'leave'; g.hub.log(`lookout: ${o.place} was not there after ${this.wait_s} s`); }
    } else if (o.phase === 'look' && o.t > o.hold) { o.phase = 'leave'; o.t = 0; this.dark(true); }
    else if (o.phase === 'leave' && o.t > DARK) { o.phase = 'back'; g.camOverride = null; g.hud.letterboxOn(false); this.wait(g.f0ToKm(o.hero), 1); }
    else if (o.phase === 'back' && o.t > 0.3 && (o.ready || o.t > 1)) { const d = o.done; this.end(); d(); }
  }
  end() { if (!this.on) return; this.on = null; this.sys.g.camOverride = null; this.sys.g.hud.letterboxOn(false); this.dark(false); }
}
