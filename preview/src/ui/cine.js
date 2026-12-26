// Cameras of the menus: the slow flight round the school of arms behind the title and the main menu, and the shots
// of the opening across Hastinapura.  Places are in world km (x east, y north) and metres above the ground, so the
// shots follow the built tiles wherever the floating origin is.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = (t) => t * t * (3 - 2 * t);

// ground (and roof) height at a km point; the far plain (not built) is at 3.2 m
function groundAt(world, x, y, roofs) {
  const p = world.toLocal(x, y); const h = world.heightAt(p, !!roofs); return h ?? 3.2;
}
function scenePoint(world, x, y, up, clearRoofs = true) {
  const p = world.toLocal(x, y);
  const g = groundAt(world, x, y, false);
  p.y = g + up;
  if (clearRoofs) { const top = groundAt(world, x, y, true); if (p.y < top + 3) p.y = top + 3; }
  return p;
}

// Title and main menu: a slow film over the real city at golden hour (Dec 22, "a cinematic title"): the circle over
// the school of arms, then slow dolly shots over the royal palace, the river steps and the streets (the opening's own
// places, SHOTS below), cut one to the next; a shot whose tiles are not in yet (they stream in behind the title) is
// passed over.  ?titletour=0: the circle only.
// (its own places: the opening's SHOTS change with the opening)
const TITLE_SHOTS = [
  { from: [9.3, 9.41, 38], to: [9.2, 9.49, 30], look: [9.0, 9.6, 8] },          // the royal palace
  { from: [9.58, 9.17, 20], to: [9.61, 9.24, 15], look: [9.78, 9.32, 2] },        // the river steps
  { from: [8.78, 9.64, 24], to: [8.87, 9.6, 20], look: [9.0, 9.5, 4] },           // streets and the assembly hall
  { from: [8.86, 9.14, 48], to: [8.79, 9.21, 32], look: [8.7, 9.3, 2] },          // the school of arms
];
const TOUR = [{ circle: true, s: 16 }, { shot: 0, s: 12 }, { shot: 1, s: 12 }, { shot: 2, s: 12 }, { shot: 3, s: 12 }];
export class TitleCam {
  constructor(ctx) { this.ctx = ctx; this.t = 0; this.a0 = 2.35; this.k = 0; this.st = 0; this.tour = new URLSearchParams(location.search).get('titletour') !== '0'; this.cuts = 0; }
  centre() {
    const m = this.ctx.manifest(); const poi = (m.pois || []).find((p) => p.id === 'school_of_arms');
    return poi ? { x: poi.pos_km[0] + 0.12, y: poi.pos_km[1] + 0.06 } : { x: m.start.x_km, y: m.start.y_km };
  }
  // the shot's places on loaded tiles
  ready(i) {
    const T = TOUR[i]; if (T.circle) return true;
    const S = TITLE_SHOTS[T.shot], w = this.ctx.world;
    return !!(w && w.tileAt(S.from[0], S.from[1]) && w.tileAt(S.look[0], S.look[1]));
  }
  update(dt) {
    const { world, camera } = this.ctx; this.t += dt; this.st += dt;
    if (this.tour && this.st > TOUR[this.k].s) {
      for (let j = 1; j <= TOUR.length; j++) { const i = (this.k + j) % TOUR.length; if (this.ready(i)) { if (i !== this.k) this.cuts++; this.k = i; break; } }
      this.st = 0;
    }
    const T = TOUR[this.k];
    if (!T.circle) {
      const S = TITLE_SHOTS[T.shot], k = ease(Math.min(1, this.st / T.s));
      const a = scenePoint(world, S.from[0], S.from[1], S.from[2]), b = scenePoint(world, S.to[0], S.to[1], S.to[2]);
      camera.position.lerpVectors(a, b, k); camera.lookAt(scenePoint(world, S.look[0], S.look[1], S.look[2], false));
      this.ctx.looks.overview = false;
      return;
    }
    const c = this.centre(); const a = this.a0 + this.t * 0.022;
    const R = 0.23;                                            // km
    const pos = scenePoint(world, c.x + Math.sin(a) * R, c.y + Math.cos(a) * R, 62);
    const look = scenePoint(world, c.x, c.y, 0, false); look.y += 6;
    camera.position.copy(pos); camera.lookAt(look);
    this.ctx.looks.overview = false;
  }
  state() { return { shot: this.k, cuts: this.cuts, tour: this.tour }; }
}

// The opening: four shots, one narration line each (strings.js INTRO).  `hero` is where the player stands at the end.
export const SHOTS = [
  { from: [10.06, 9.02, 150], to: [9.98, 9.14, 128], look: [9.0, 9.5, 0], wide: true, place: true },   // the city from over the Ganga
  { from: [9.3, 9.41, 38], to: [9.2, 9.49, 30], look: [9.0, 9.6, 8] },                                    // the royal palace
  { from: [8.86, 9.14, 48], to: [8.79, 9.21, 32], look: [8.7, 9.3, 2] },                                  // the school of arms
  { hero: true },                                                                                          // down to the bow carrier
];
// seconds a line stays: time to read it calmly (1 s + 0.05 s a letter, 3.8 s at the least).  It was 6.5 s and more, and
// the player had no control for 71 s between the battle and the school; now about 30 s, and a tap goes on at once
export const lineSeconds = (text) => Math.max(3.8, 1 + 0.05 * (text || '').length);

export class IntroCam {
  constructor(ctx) { this.ctx = ctx; this.i = -1; this.t = 0; this.dur = 1; }
  shot(i, dur) { this.i = i; this.t = 0; this.dur = dur; this.cache = null; }
  points() {
    const { world, state } = this.ctx; const s = SHOTS[this.i];
    if (s.hero) {
      // from behind and above the hero down to over his shoulder
      const yaw = state.yaw, back = V(-Math.sin(yaw), 0, -Math.cos(yaw)), right = V(-Math.cos(yaw), 0, Math.sin(yaw));
      const head = state.pos.clone().add(V(0, 1.6, 0));
      return { a: head.clone().addScaledVector(back, 26).addScaledVector(right, 6).add(V(0, 16, 0)), b: head.clone().addScaledVector(back, 3.4).addScaledVector(right, 0.9).add(V(0, 0.5, 0)),
        la: head.clone().addScaledVector(back, -12), lb: head.clone().addScaledVector(back, -8).add(V(0, -0.4, 0)) };
    }
    const a = scenePoint(world, s.from[0], s.from[1], s.from[2]), b = scenePoint(world, s.to[0], s.to[1], s.to[2]);
    const l = scenePoint(world, s.look[0], s.look[1], s.look[2], false);
    return { a, b, la: l, lb: l };
  }
  update(dt) {
    if (this.i < 0) return;
    this.t += dt;
    const k = ease(Math.min(1, this.t / this.dur));
    const p = this.points();
    this.ctx.camera.position.lerpVectors(p.a, p.b, k);
    this.ctx.camera.lookAt(V().lerpVectors(p.la, p.lb, k));
    this.ctx.looks.overview = !!SHOTS[this.i].wide;
  }
}
