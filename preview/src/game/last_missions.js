// What two last missions of the endings need and nothing else has (docs/design/28-endings.md, package E9), asked for with a plain
// param of a goal; the C# runtime needs none of it, a mission without it pays nothing:
//   riderless (any goal)   horses with empty saddles and burning brushwood tied behind them come out of the night, run at a place and turn
//                          off to both sides before it: { "from": [locs], "to": loc, "n": 5, "turn_m": 13, "hurt": 9 }.  Who stands in their
//                          way is thrown down.  They come when the goal begins and are gone when they are 90 m off or the mission ends.
// Cost: a horse is the page's own model (3 on a phone, 2 on a small one), its fire 1 draw.
import * as THREE from 'three';
import { RQ } from '../render/quality.js';
import { audio } from '../audio/audio.js';
import { loadHorse, makeHorse, animateHorse } from './player/mount.js';
import { makeFlame } from '../render/flame.js';
import { part, plainMat } from './prop_plain.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), len2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const PACE = 8.6;
// ---- the rule, without a picture (preview/test_last_missions.mjs): where a horse runs next.  It runs at the place in its own lane, and
// turn_m before it swings off to its own side and does not come back
export function runs(h, to, turnM) {
  const dx = to.x - h.x, dz = to.z - h.z, d = Math.hypot(dx, dz) || 1; if (h.off || d < turnM + Math.abs(h.lane) * 0.4) { h.off = true; const a = h.away; return { x: a.x, z: a.z }; }
  return { x: dx / d, z: dz / d };
}
// away from the place, to the side of its lane: never on toward it
export function awayFrom(from, to, side) { const dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, x = -uz * side - ux * 0.45, z = ux * side - uz * 0.45, l = Math.hypot(x, z); return { x: x / l, z: z / l }; }

// ---- hours have passed between two stages: at least one by the file's own clock
const MINE = /^ch18_end_the_(barley_wall|toll)$/;
export const hourOf = (st) => { const a = (st.on_enter || []).find((x) => x.do === 'set_time'); return a ? Number(a.hour) : null; };
export const later = (a, b) => a !== null && a !== undefined && b !== null && Math.abs(b - a) >= 0.9;

let brush = null;
function brushwood() { if (!brush) { const P = []; for (let i = 0; i < 9; i++) part(P, new THREE.CylinderGeometry(0.018, 0.03, 1.1, 5).rotateX(Math.PI / 2), i % 3 ? 0x4a3018 : 0x2a1a10, Math.sin(i * 2.4) * 0.2, 0.16 + 0.1 * (i % 3), -0.3, 0.1 * Math.sin(i * 5), 0.25 * Math.sin(i * 3.1)); part(P, new THREE.CylinderGeometry(0.014, 0.014, 1.5, 4), 0xb99a62, 0, 0.62, 0.75, 1.05); brush = mergeGeometries(P, false); } return new THREE.Mesh(brush, plainMat); }
let pad = null;
function saddle() { if (!pad) { const P = []; part(P, new THREE.BoxGeometry(0.62, 0.05, 0.72), 0x7a2f26, 0, 0, 0); for (const s of [-1, 1]) part(P, new THREE.BoxGeometry(0.05, 0.42, 0.66), 0x7a2f26, s * 0.31, -0.19, 0, 0, 0, s * 0.12); part(P, new THREE.CylinderGeometry(0.07, 0.07, 0.5, 7).rotateZ(Math.PI / 2), 0xc7a45a, 0, 0.06, 0.32); pad = mergeGeometries(P, false); } return new THREE.Mesh(pad, plainMat); }

export class LastMissions {
  constructor(sys) {
    this.sys = sys; this.g = sys.g; this.H = null; this.count = 0; this.hour = null; const b = this.g.bus;
    b.on('ObjectiveStarted', (e) => { const p = e.def && e.def.params; if (p && p.riderless) this.come(e.def.id, p.riderless); });
    // who fell in a fight of these missions is gone when hours have passed (mission_fights.js keeps them while anybody can see them)
    b.on('StageStarted', (e) => { const r = this.g.runner, st = r && r.ctx && r.ctx.def && (r.ctx.def.stages || []).find((s) => s.id === (e && e.stageId)), F = this.sys.fights; if (!st || !MINE.test(r.ctx.def.id)) return; const h = hourOf(st), was = this.hour; if (h !== null) this.hour = h; if (F && later(was, h)) { for (const x of F.lying) if (!x.gone) this.g.despawnNpc(x.id); F.lying = []; } });
    for (const k of ['MissionEnded', 'MissionRetry', 'MissionSkipped']) b.on(k, () => this.clear());
  }
  come(id, c) {
    this.clear(false); const g = this.g, to = g.locF0(c.to), from = [].concat(c.from || []).map((l) => g.locF0(l)).filter(Boolean); if (!to || !from.length) return;
    const n = RQ.lite ? 2 : RQ.phone ? 3 : c.n || 5, H = this.H = { id, c, to, list: [], hurtT: 0 };
    loadHorse(g.c.base, g.world).then((src) => {
      if (this.H !== H) return;
      for (let i = 0; i < n; i++) {
        const a = from[i % from.length], d = len2(a, to) || 1, ux = (to.x - a.x) / d, uz = (to.z - a.z) / d, k = Math.floor(i / from.length), side = i % 2 ? 1 : -1, lane = side * (1.2 + k * 1.6), o = new THREE.Group(), M = makeHorse(src); o.add(M.o);
        const s = saddle(); s.position.set(0, M.height * 0.66, 0.05); o.add(s); const w = brushwood(); w.position.z = M.minZ - 0.9; o.add(w); const f = makeFlame(0.95); f.position.set(0, 0.35, M.minZ - 1.1); o.add(f);
        const h = { o, M, x: a.x - uz * lane - ux * k * 5, z: a.z + ux * lane - uz * k * 5, lane, away: awayFrom(a, to, side), yaw: Math.atan2(ux, uz), off: false, gone: false, snd: 0.3 * i }; o.position.set(h.x, a.y, h.z); g.onGround(o.position); o.rotation.y = h.yaw; g.root.add(o); H.list.push(h); this.count++;
      }
    }).catch(() => { /* no horse in this build: the men come all the same */ });
  }
  clear(all = true) { if (all) this.hour = null; if (!this.H) return; for (const h of this.H.list) this.drop(h); this.H = null; }
  drop(h) { if (h.o.parent) h.o.parent.remove(h.o); h.o.traverse((c) => { if (c.isSkinnedMesh && c.skeleton) c.skeleton.dispose(); }); h.gone = true; }
  update(dt) {
    const H = this.H; if (!H || !(dt > 0) || this.sys.dark || (this.g.runner && this.g.runner.state !== 'stage')) return; const hero = this.g.heroF0(); H.hurtT -= dt;
    for (const h of H.list) {
      if (h.gone) continue; const w = runs(h, H.to, H.c.turn_m || 13), yaw = Math.atan2(w.x, w.z); let q = ((yaw - h.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; h.yaw += THREE.MathUtils.clamp(q, -dt * 2.6, dt * 2.6);
      h.x += Math.sin(h.yaw) * PACE * dt; h.z += Math.cos(h.yaw) * PACE * dt; h.o.position.set(h.x, h.o.position.y, h.z); this.g.onGround(h.o.position); h.o.rotation.y = h.yaw; animateHorse(h.M, PACE, dt);
      h.snd -= dt; if (h.snd <= 0) { h.snd = 0.24; try { audio.play('hoof_dirt', { pos: this.g.sceneOf(h.o.position), gain: 0.8, rate: 0.85 + 0.1 * (this.count % 3), ref: 12 }); } catch { /* no sound */ } }
      if (H.hurtT <= 0 && len2(h, hero) < 1.5) { H.hurtT = 1.4; this.sys.hurtHero(H.c.hurt || 9); if (this.g.feel && this.g.feel.shake) this.g.feel.shake(0.2); }
      if (h.off && len2(h, H.to) > 90) this.drop(h);
    }
  }
  testApi() { return { count: this.count, horses: this.H ? this.H.list.map((h) => ({ off: h.off, gone: h.gone, m: Math.round(len2(h, this.H.to)) })) : [] }; }
}
