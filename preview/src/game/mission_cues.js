// The cues of a mission (docs/design/26-big-missions.md N2, N6, N8): it calls the music, shows a thing with the camera, and gives
// his hands something to do while he waits.
//   { "do": "set_music", "value": "calm|explore|tension|chase|combat|silence|auto", "sting": "conch", "seconds": 8 }
//   { "do": "look", "location": "loc_...", "seconds": 2, "m": 14 }      or "target": who or what (an entity's id, an npc_ id)
//   { "type": "wait", "time_limit_s": 14, "params": { "hands": "hush|steady|beat" } }
// One rule over all of them: what the mission took is given back.  off() is called by the mission's runner at the end, at a fail,
// a retry, a skip and when a save is loaded (mission.js cuesBack), and then the music, the camera and the stick are the player's.
import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import { access } from '../ui/access.js';
import { darken, isDark } from './dark.js';
import { setSight } from '../render/sightcut.js';
import { camFloor } from './camclear.js';
import { inBeast } from './scene_shot.js';
import { WaitHands } from './wait_hands.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (k) => k * k * (3 - 2 * k);
export const CALLS = ['calm', 'explore', 'tension', 'chase', 'combat', 'silence'], STINGS = ['victory', 'defeat', 'conch', 'swell'];
export const SILENCE_S = 12, SILENCE_MOST = 30;          // a silence is a breath held, not a broken sound: it ends by itself
const FAR = 120;                    // from further off the place is shown as from a lookout (lookout.js): its houses are not drawn from here
const WAIT_S = 3, DIP_S = 0.35;     // so long the look waits for the light and for the bodies; the way into the dark
const GLIDE_M = 45, TURN = 1.9;     // a longer way, or a wider turn (rad), is no glide but a short dark moment
const BIG = /chariot|cart|wagon|horse|bullock|elephant|_ox/;          // things as wide as a beast stand before a lens like one
const FIGHT_M = 20;                 // a foe so near is a fight

// does the way from a to b pass through somebody who stands at p (his feet; h: how tall)?
export function meetsBody(a, b, p, h = 1.85, r = 0.5) {
  const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz; let t = l2 > 1e-9 ? clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / l2, 0, 1) : 0;
  if (Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z) > r) return false; const y = a.y + (b.y - a.y) * t; return y > p.y - 0.2 && y < p.y + h + 0.15;
}
// where the camera may stand to show `at`: from his side first, then round it, higher, nearer and further.  yaw: the side to begin with
export function* places(at, yaw, m, person) {
  const side = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, Math.PI], up = person ? [0.1, 0.3, 0.6] : [0.32, 0.55, 0.85, 0.14];
  for (const k of [1, 0.75, 1.3, 0.5]) for (const e of up) for (const s of side) { const a = yaw + s, c = Math.cos(e) * m * k; yield V(at.x + Math.sin(a) * c, at.y + Math.sin(e) * m * k, at.z + Math.cos(a) * c); }
}

export class Cues {
  constructor(g, sound = audio) { this.g = g; this.sound = sound; this.called = null; this.left = 0; this.on = null; this.log = []; this.hands = new WaitHands(g);
    if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('pointerdown', (e) => { if (!(e.target && e.target.closest && e.target.closest('button, .ui-pausebtn'))) this.tap(); }, true);
  }
  note(o) { this.log.push(o); if (this.log.length > 30) this.log.shift(); }

  // ---- the music (audio/music.js asks for `mood`)
  get mood() { return this.called; }
  music(value, sting, seconds) {
    if (value === 'auto') this.called = null;
    else if (CALLS.includes(value)) { this.called = value; this.left = value === 'silence' ? clamp(Number(seconds) || SILENCE_S, 1, SILENCE_MOST) : Infinity; }
    if (STINGS.includes(sting) && this.sound && this.sound.music) this.sound.music.sting(sting);
    this.note({ music: value ?? null, sting: sting ?? null });
  }

  // ---- the look
  // what is to be seen: { at() its middle, half its size, person, yaw where its face looks }, or null
  thing(id) {
    const g = this.g; if (!id) return null;
    if (id.startsWith('loc_')) { const km = g.location(id); if (!km) return null; const p = g.kmToF0(km), y = (g.ground(p) ?? p.y) + 1.3; return { km, at: () => g.sceneOf(p.clone().setY(y)), half: 0.3, m: 14 }; }
    const n = g.npcByMission(id); if (n && !n.gone) { const low = n.dead || n.down; return { km: g.f0ToKm(n.pos), n, person: !n.animalObj, at: () => (n.animalObj ? g.sceneOf(n.pos).add(V(0, 1.1, 0)) : g.face(n).clone().add(V(0, low ? 0 : -0.22, 0))), ready: () => !!n.loaded || !!n.animalObj, half: 0.12, m: n.animalObj ? 7 : 4, yaw: low || n.animalObj ? undefined : n.yaw }; }
    const c = g.runner.ctx, e = c ? c.entityIdOf(id) : id, p = g.props.get(e); if (!p || !p.obj) return null;
    const size = V(1, 1, 1), mid = V(0, 0.6, 0), b = new THREE.Box3(); p.obj.updateWorldMatrix(true, true); b.setFromObject(p.obj); if (!b.isEmpty()) { b.getSize(size); b.getCenter(mid).sub(g.sceneOf(p.pos)); if (mid.length() > 12) mid.set(0, 0.6, 0); }
    const s = Math.max(size.x, size.y, size.z); return { km: g.f0ToKm(p.pos), at: () => g.sceneOf(p.pos).add(mid), half: Math.min(0.3, s * 0.3), skin: Math.min(3, s * 0.6), m: clamp(s * 1.9, 3.5, 30), n: p };
  }
  // why there is no look now (null: there may be one)
  not() {
    const g = this.g, h = g.c.heroControls, hero = g.state.pos;
    if (g.cine || g.choice || g.bigChoice || g.failInfo || g.passShown || g.endingRunning || (g.coldOpen && !g.coldFight)) return 'a scene';
    if (g.sys.mg || g.sys.view.on || g.arch || g.aiming || g.sys.race) return 'his hands are full';
    if (this.fight()) return 'a fight';
    if (g.heat && g.heat.level > 0) return 'he is hunted'; if (!(g.sys.heroHp > 0)) return 'he is down';
    return h && h.moves && h.moves.swim && hero ? 'he swims' : null;
  }
  fight() { const h = this.g.c.heroControls, hero = this.g.state.pos; return !!(h && h.melee && h.melee.foes().some((a) => !a.down && !a.gone && a.pos(V()).distanceTo(hero) < FIGHT_M)); }
  look(a, ctx) {
    const o = { id: a.target || a.location, ctx, hold: clamp(Number(a.seconds) || 2, 1, 6), m: Number(a.m) || 0, phase: 'wait', t: 0, last: performance.now(), handle: { done: false, blocking: true } };
    if (this.on) this.end('the next one'); this.on = o; return o.handle;
  }
  get showing() { return !!this.on && this.on.phase !== 'wait'; }          // the picture is not the player's: he is locked, unhurt, and the clocks stand
  skip(o, why) { this.note({ look: o.id, not: why }); this.g.hub.log(`look ${o.id}: left out (${why})`); this.end(why); }

  begin(o) {
    const g = this.g, T = this.thing(o.id); if (!T) return this.skip(o, 'nothing there'); const cam = g.camera, at = T.at();
    if (at.distanceTo(g.state.pos) > FAR) { this.away(o, T); return; }
    const m = o.m || T.m, V0 = this.view(T, at, m, cam.position); if (!V0) return this.skip(o, 'no clear view');
    o.T = T; o.eye = at.clone(); o.cam = V0; o.push = V0.clone().lerp(at, access.calm ? 0 : 0.07); const s = g.state;
    o.was = { pos: cam.position.clone(), quat: cam.quaternion.clone(), ahead: cam.position.clone().add(V(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(Math.max(4, at.distanceTo(cam.position)))), yaw: s.camYaw, pitch: s.camPitch, dist: s.camDist };
    o.way = access.calm ? null : this.way(o.was.pos, V0, o.was.ahead, at); o.s = o.way ? clamp(o.was.pos.distanceTo(V0) / 16, 0.65, 1.3) : DIP_S;
    o.phase = o.way ? 'go' : 'dark'; o.t = 0; this.halt(); g.hud.letterboxOn(true); if (!o.way) darken(g, 'look', true);
    g.camOverride = o.over = () => this.camera(); this.note({ look: o.id, m: +V0.distanceTo(at).toFixed(1), glide: !!o.way });
  }
  // too far off to be drawn from here: the lookout's eye, over the place, the story standing still meanwhile
  away(o, T) {
    const g = this.g; o.phase = 'far'; this.note({ look: o.id, far: true }); this.halt(); const done = () => { if (this.on === o) { this.rest(); this.end('seen'); } };
    g.sys.view.show(o.id.startsWith('loc_') ? o.id : { km: T.km }, o.hold, done, null, o.m);
  }
  // the place for the camera: a clear line to the thing, over the ground, in nobody and with nobody before the lens
  view(T, at, m, from) {
    const side = Math.atan2(from.x - at.x, from.z - at.z); let yaw = side;
    if (T.yaw !== undefined) { const d = Math.atan2(Math.sin(side - T.yaw), Math.cos(side - T.yaw)); yaw = T.yaw + clamp(d, -0.6, 0.6); }          // (a person is shown from the side of his face)
    let n = 0; for (const c of places(at, yaw, m, T.person)) { if (n++ > 150) break; if (this.stands(c) && !this.crowded(c, at, T.n) && this.clear(c, at, T)) return c; }
    return null;
  }
  stands(c) { const W = this.g.world, y = W.heightAt(c, true, c.y + 0.3); return c.y > camFloor(y, 0.45) && !inBeast(this.g, c); }
  clear(c, at, T) {
    const g = this.g, d = at.clone().sub(c), len = d.length(), to = c.clone().addScaledVector(d, Math.max(0.3, len - (T.skin || 0)) / len), side = V(-d.z, 0, d.x).normalize();
    return [0, -T.half, T.half].every((s) => { const a = c.clone().addScaledVector(side, s * 0.5), b = to.clone().addScaledVector(side, s); return g.lineOfSight(a, b) && g.lineOfSight(b, a); });          // (both ways: from inside a house its walls are not met)
  }
  bodies(not) { const g = this.g, L = []; for (const n of g.npcs.values()) if (n !== not && !n.gone && n.pos && n.loaded !== false) L.push({ p: g.sceneOf(n.pos), h: n.dead || n.down ? 0.5 : n.animalObj ? 1.9 : n.height || 1.75, r: n.animalObj ? 1.1 : 0.42 });
    for (const n of (g.c.walkers && g.c.walkers()) || []) if (!n.away && n.obj && n.obj.position) L.push({ p: n.obj.position, h: 1.8, r: 0.42 });          // (the people of the town)
    for (const p of g.props.values()) if (p !== not && p.pos && BIG.test(p.model || '')) L.push({ p: g.sceneOf(p.pos), h: 2.2, r: 1.6 });
    return L; }
  him() { const g = this.g, h = g.c.heroControls, M = h && h.mount, up = !!(M && (M.riding || M.driving)) || !!g.sys.vehicle; return { p: g.state.pos, h: up ? 3 : 1.85, r: up ? 1.3 : 0.42 }; }
  crowded(c, at, who) { return [this.him(), ...this.bodies(who)].some((b) => meetsBody(c, at, b.p, b.h, b.r)); }
  // a smooth way there that goes through no wall and through nobody: straight, or in a bow over or beside him; null: none
  way(a, b, ahead, at) {
    const len = a.distanceTo(b), u = ahead.clone().sub(a), v = at.clone().sub(b); if (len > GLIDE_M || u.angleTo(v) > TURN || u.angleTo(at.clone().sub(a)) > TURN) return null;
    const side = V(b.z - a.z, 0, a.x - b.x); if (side.length() > 0.01) side.normalize(); const all = [this.him(), ...this.bodies(null)];
    for (const [up, off] of [[0, 0], [1.4, 0], [0.3, 1.8], [0.3, -1.8], [2.8, 0], [1.6, 2.6], [1.6, -2.6], [5, 0]]) {
      const c = a.clone().lerp(b, 0.5).addScaledVector(side, off * 2); c.y = Math.max(a.y, b.y, c.y) + up * (up ? 1.6 : 0); if (!up && !off) c.y = (a.y + b.y) / 2;
      const p = (k) => a.clone().multiplyScalar((1 - k) * (1 - k)).addScaledVector(c, 2 * k * (1 - k)).addScaledVector(b, k * k); let q = a, ok = true;
      for (let i = 1; i <= 10 && ok; i++) { const r = p(i / 10), y = this.g.world.heightAt(r, true, r.y + 0.3); ok = r.y > camFloor(y, 0.25) && !all.some((o) => meetsBody(q, r, o.p, o.h, o.r)) && this.g.lineOfSight(q, r) && this.g.lineOfSight(r, q); q = r; }
      if (ok) return p;
    }
    return null;
  }
  halt() { const g = this.g, h = g.c.heroControls, M = h && h.mount, s = g.state; s.speed = 0; if (!M) return; if (M.riding || M.driving) { M.gait = 0; M.back = 0; } if (M.driving && M.chariot) M.chariot.speed = 0; else if (M.riding && M.horse) M.horse.speed = 0; }
  // the picture for this moment (g.camOverride); null: the player's own
  camera() {
    const o = this.on; if (!o || !o.T) return null; const k = ease(clamp(o.t / o.s, 0, 1)), now = o.T.at(); if (now.distanceTo(o.eye) < 3) o.eye.lerp(now, 0.08);
    if (o.phase === 'dark' || (o.phase === 'light' && o.t < 0)) return null;
    let pos, look = o.eye.clone(); const held = o.cam.clone().lerp(o.push, o.held || 0);
    if (o.phase === 'go') { pos = o.way(k); look = o.was.ahead.clone().lerp(o.eye, k); } else if (o.phase === 'back' && o.way) { pos = o.home(k); look = o.eye.clone().lerp(o.was.ahead, k); } else pos = held;
    this.g.camera.position.copy(pos); this.g.camera.lookAt(look); setSight(this.g.camera, null); return { pos, look };
  }
  tick(gdt) {
    if (this.called && (this.left -= gdt) <= 0) { this.called = null; this.note({ music: 'auto', why: 'the silence is over' }); }
    this.hands.tick(gdt, !this.showing && !this.g.cine && !this.g.choice && !this.g.failInfo && !this.g.passShown && !this.g.sys.mg && !this.g.sys.view.on && !this.fight());
    const o = this.on, g = this.g; if (!o) return; const now = performance.now(), dt = Math.max(gdt, Math.min(0.5, (now - o.last) / 1000)); o.last = now; o.t += dt;
    if (o.ctx !== g.runner.ctx) { this.end('the mission is over'); return; }
    try { this.go(o, g, dt); } catch (e) { g.hub.log('look: ' + (e && e.message)); this.end('a fault'); }
  }
  go(o, g, dt) {
    if (o.phase === 'far') { if (!g.sys.view.on) this.end('the lookout is over'); return; }
    if (o.phase === 'wait') {
      const why = this.not(); if (why) return this.skip(o, why);
      if ((isDark(g) || g.sys.dark || g.camOverride) && o.t < WAIT_S) return; if (isDark(g) || g.camOverride) return this.skip(o, 'it is dark');
      const T = this.thing(o.id); if (T && T.ready && !T.ready() && o.t < WAIT_S) return; this.begin(o); return;
    }
    this.halt(); const s = g.state; s.camYaw = o.was.yaw; s.camPitch = o.was.pitch; s.camDist = o.was.dist;
    if (g.failInfo || g.cine || g.choice || g.camOverride !== o.over) return this.end('something else needs the picture');
    if (o.phase === 'dark' && o.t > DIP_S) { o.phase = 'look'; o.t = 0; darken(g, 'look', false); }
    else if (o.phase === 'go' && o.t > o.s) { o.phase = 'look'; o.t = 0; }
    else if (o.phase === 'look') {
      o.held = ease(clamp(o.t / o.hold, 0, 1)); const c = o.cam.clone().lerp(o.push, o.held);
      if (o.t > o.hold || o.tapped) this.leave(o, c); else if (o.t > 0.3 && this.bodies(o.T.n).some((b) => meetsBody(c, c, b.p, b.h, 0.3))) this.leave(o, c, true);
    } else if (o.phase === 'back' && o.t > o.s) { if (!o.way) darken(g, 'look', false); this.end(o.tapped ? 'a tap' : 'seen'); }
  }
  leave(o, c, dark) {
    o.home = o.way && !dark ? this.way(c, o.was.pos, o.eye, o.was.ahead) : null; if (!o.home) o.way = null; o.held = o.held || 0; o.cam = c.clone(); o.push = c.clone();
    o.phase = 'back'; o.t = 0; o.s = o.way ? clamp(o.s * 0.85, 0.5, 1) : DIP_S; if (!o.way) darken(this.g, 'look', true);
  }
  tap() { const o = this.on; if (!o || !o.T || (o.phase !== 'look' && o.phase !== 'go') || (o.phase === 'look' && o.t < 0.15) || (o.phase === 'go' && o.t < 0.3)) return false; o.tapped = true; return true; }
  key(e) { if (this.hands.key(e, true)) return true; if (!this.showing || e.code === 'Escape' || e.code === 'KeyP') return false; this.tap(); return true; }
  rest() { const h = this.g.c.heroControls, ui = h && h.ui; if (ui && ui.restStick) ui.restStick(); }          // (a thumb that lies on the glass steers nothing before it moves)
  end(why) {
    const o = this.on, g = this.g; if (!o) return; this.on = null; o.handle.done = true; o.why = why; this.last = { id: o.id, why }; if (o.phase === 'far' && g.sys.view.on) g.sys.view.end(); darken(g, 'look', false);
    if (!o.T) return; if (g.camOverride === o.over) g.camOverride = null; if (!g.cine && !g.bigChoice) g.hud.letterboxOn(false); const s = g.state; s.camYaw = o.was.yaw; s.camPitch = o.was.pitch; s.camDist = o.was.dist; g.camera.position.copy(o.was.pos); g.camera.quaternion.copy(o.was.quat); this.rest();
    // (a quiet wait with something for the hands follows: he keeps before his eyes what he was shown, Karna at his prayer)
    const q = ((o.ctx && o.ctx.stage && o.ctx.stage.objectives) || []).some((x) => x.type === 'wait' && x.params && x.params.hands), at = q && o.T.at(); if (at) s.camYaw = Math.atan2(at.x - s.pos.x, at.z - s.pos.z);
  }
  // all of it is the player's again
  off() { this.called = null; this.end('the mission let go'); this.hands.close(); }
}
