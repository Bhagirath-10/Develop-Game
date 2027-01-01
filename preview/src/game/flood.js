// The river comes over the bank (the last mission "The Water Comes", docs/design/28-endings.md, package e7).  Any goal of a stage may say:
//   "flood": { "at": loc, "from": 0.2, "to": 0.7, "s": 60, "beams": 3, "rain": true }
// The water then stands "from" metres over the ground at that place and rises (or falls) to "to" in "s" seconds.  It is asked for by the
// stage itself, so a checkpoint, a skipped part or a loaded game has the same water again; a stage that says nothing keeps what is there, and
// it is gone when the mission ends.  The C# runtime needs none of it; a mission without it pays nothing.
//   beams   that many roof beams come down with the stream where it is deep; one that hits him hurts a little (params.flood_flag: the flag it sets; one_if: a flag, and only one comes)
//   rain    thin lines round the camera
// The hill of broken pots (MOUND) is the dry place: who walks up it stands on it (scene_places.js lift, patched here).  So are the small raised floors
// of mud: the potter's own under the wheel, and those where the children, the blind man and the seed wait.
// Cost: the sheet 1 draw (6 400 triangles, 5 000 on a phone), the rain 1, a beam 1 each.
import * as THREE from 'three';
import { RQ } from '../render/quality.js';
import { audio } from '../audio/audio.js';
import { WATER_Y, RIVER_Y, setWater } from './water_level.js';

export const FLOOD_ID = 'ch18_end_the_water_comes', MOUNDS = [{ at: 'loc_wc_hill', top: 9, base: 18, high: 2.3 }, { at: 'loc_wc_far', top: 2.4, base: 7, high: 2 }, { at: 'loc_wc_wheel', top: 2.2, base: 3.5, high: 0.65 }, ...['kid_1', 'kid_2', 'blind', 'seed'].map((k) => ({ at: 'loc_wc_' + k, top: 1, base: 1.7, high: 0.7 }))], MOUND = MOUNDS[0];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// ---- the rules, without a picture (preview/test_last_lesson_water.mjs)
// so high is the hill, d metres from its middle: a flat top, a soft slope
export function moundUp(d, M = MOUND) { if (d >= M.base) return 0; if (d <= M.top) return M.high; const k = (M.base - d) / (M.base - M.top); return M.high * k * k * (3 - 2 * k); }
// where the water stands t seconds after the stage began (metres over the ground at its place)
export function levelAt(f, t) { const s = Math.max(1, Number(f.s) || 1), k = clamp(t / s, 0, 1); return f.from + (f.to - f.from) * k; }
// what a stage asks for: the first of its goals that speaks of the water
export function floodOf(stage) { for (const o of (stage && stage.objectives) || []) if (o.params && o.params.flood) return o.params.flood_flag ? { ...o.params.flood, beam_flag: o.params.flood_flag } : o.params.flood; return null; }

const LINES = (() => { const a = [], step = RQ.phone ? 5 : 4; for (let v = 0; v <= 100; v += step) a.push(v); a.push(108, 120, 138, 162, 195, 240); return [...a.slice(1).reverse().map((v) => -v), ...a]; })();
const T = { value: 0 }, LEVEL = { value: 0 };
function sheetMat() {
  const m = new THREE.MeshStandardMaterial({ color: 0x6d5a41, roughness: 0.52, metalness: 0, envMapIntensity: 1.0, transparent: true, opacity: 0.95, depthWrite: false }); m.name = 'flood_water';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = T; sh.uniforms.uLevel = LEVEL;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float bed;\nvarying float vBed;\nvarying vec2 vP;').replace('#include <project_vertex>', '#include <project_vertex>\nvBed = bed; vP = position.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT;\nuniform float uLevel;\nvarying float vBed;\nvarying vec2 vP;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      float deep = uLevel - vBed + 0.05 * sin(vP.x * 0.9 + sin(vP.y * 0.7) * 1.4) * sin(vP.y * 1.1 + 0.6), far = length(vP);
      vec2 q = vP - vec2(0.75, 0.45) * uT; float s1 = sin(q.x * 0.55 + sin(q.y * 0.8) * 1.5) * sin(q.y * 0.42 - q.x * 0.31), s2 = sin(q.x * 1.7 - q.y * 1.1 + s1 * 2.0) * 0.5 + 0.5;
      diffuseColor.rgb *= 0.86 + 0.2 * s1 + 0.12 * s2;
      float foam = smoothstep(0.0, 0.03, deep) * (1.0 - smoothstep(0.05, 0.13, deep)) + 0.28 * smoothstep(0.93, 1.0, s2 * (0.8 + 0.3 * s1));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.56, 0.45), clamp(foam, 0.0, 1.0) * 0.55);
      diffuseColor.a *= smoothstep(0.0, 0.05, deep) * mix(0.5, 1.0, smoothstep(0.0, 0.4, deep)) * (1.0 - smoothstep(190.0, 236.0, far));`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      { vec2 r = vP * 2.1 - vec2(1.6, 0.9) * uT; vec3 b = vec3(cos(r.x + sin(r.y)) * 0.06 + 0.05 * cos(q.x * 1.3), 0.0, cos(r.y * 0.8 - r.x * 0.6) * 0.06); normal = normalize(normal + (viewMatrix * vec4(b, 0.0)).xyz); }`);
  };
  m.customProgramCacheKey = () => 'flood-water'; return m;
}
// rain: each line falls by itself in the shader; the box of it goes with the camera
function rainLines() {
  const n = RQ.lite ? 220 : RQ.phone ? 320 : 620, p = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = Math.random() * 22, y = Math.random() * 11, z = Math.random() * 22; p.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('end', new THREE.BufferAttribute(e, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: T, uCam: { value: V() } }, vertexShader: 'attribute float end;uniform float uT;uniform vec3 uCam;varying float vA;void main(){vec3 b=vec3(22.,11.,22.);vec3 p=position-vec3(uT*1.4,uT*(12.+fract(position.x*7.)*4.),uT*.5);p=mod(p-uCam+b*.5,b)-b*.5;vA=.34*smoothstep(1.2,3.,length(p))*(1.-smoothstep(8.,11.,length(p.xz)));p+=end*vec3(.03,.34,.01);gl_Position=projectionMatrix*viewMatrix*vec4(p+uCam,1.);}', fragmentShader: 'varying float vA;void main(){gl_FragColor=vec4(.66,.73,.8,vA);}' });
  const o = new THREE.LineSegments(g, m); o.name = 'flood_rain'; o.frustumCulled = false; o.renderOrder = 5; return o;
}
const FLOATS = /boat|\blog|log_/i, WORDS = { hit: { en: 'A beam hit you! Look upstream.', hi: 'शहतीर लगा! बहाव की ओर देखते रहो।' }, beams: { en: 'Roof beams come with the stream. Step aside.', hi: 'बहाव में छतों के शहतीर आ रहे हैं। हटते रहो।' } };
export const FLOW = { x: 0.857, z: 0.514, mps: 2.3 };          // the stream runs south-east, as the Ganga does here

export class Flood {
  constructor(sys) {
    this.sys = sys; this.g = sys.g; this.on = null; this.beams = []; const b = this.g.bus;
    b.on('StageStarted', (e) => { const c = this.g.runner && this.g.runner.ctx, st = c && c.def && (c.def.stages || []).find((s) => s.id === (e && e.stageId)); if (!st) return; if (c.def.id === FLOOD_ID) this.hill(); const f = floodOf(st); if (f) this.start(f); });
    b.on('MissionEnded', () => this.end()); this.look = 0;
  }
  // who walks on the hill of sherds stands on it: the places' own way to raise a floor
  hill() {
    const g = this.g, S = g.places; this.mid = null; this.hillOn = true; if (!S || S.liftHill) return; const old = S.lift.bind(S); S.liftHill = true;
    S.lift = (v, y) => { const a = old(v, y); if (!this.hillOn) return a; return Math.max(a, this.heapUp(v)); };
  }
  // (the heaps' middles, in the mission's frame, where scene_places.js sets them; not by location(): that asks for the ground, and the ground asks here)
  mids() { if (!this.mid) { const g = this.g, P = MOUNDS.map((M) => g.rawLocation(M.at, 0)); if (P.some((k) => !k)) return []; this.mid = P.map((k) => { const p = g.kmToF0(k); return { x: p.x, z: p.z }; }); } return this.mid; }
  heapUp(v) { let up = 0; this.mids().forEach((m, i) => { const d = Math.hypot(v.x - m.x, v.z - m.z); if (d < MOUNDS[i].base) up = Math.max(up, moundUp(d, MOUNDS[i])); }); return up; }
  get up() { const f = this.on; return f && f.y !== undefined ? f.y : null; }
  start(f) {
    const was = this.on, now = was && was.over !== undefined ? was.over : null, from = now !== null && Math.abs(now - f.from) < 0.45 ? now : f.from;          // (the stage before left it a little higher: it does not jump back)
    this.on = { f: { ...f, from }, t: 0, base: was && was.f.at === f.at ? was.base : null, over: from }; if (this.on.base !== null) this.set(); if (!f.beams) this.noBeams(); this.told = false;
  }
  set() { const o = this.on; o.over = levelAt(o.f, o.t); o.y = o.base + o.over; setWater(Math.max(RIVER_Y, o.y)); LEVEL.value = o.y; }
  end() { this.on = null; this.hillOn = this.lives(); this.mid = null; setWater(RIVER_Y); this.noBeams(); for (const k of ['sheet', 'rain']) if (this[k]) { this.g.root.remove(this[k]); this[k].geometry.dispose(); this[k].material.dispose(); this[k] = null; } }
  noBeams() { for (const b of this.beams) this.g.root.remove(b.o); this.beams = []; }
  build() {
    const g = this.g, m = this.mids()[0] || g.locF0(this.on.f.at), n = LINES.length, pos = new Float32Array(n * n * 3), bed = new Float32Array(n * n), nor = new Float32Array(n * n * 3), ix = [], v = V(); let miss = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; v.set(m.x + LINES[i], 0, m.z + LINES[j]); let h = g.world.heightAt(g.sceneOf(v.clone()), false); if (h === null || h === undefined) { h = this.on.base - 0.2; if (Math.hypot(LINES[i], LINES[j]) < 110) miss++; } pos.set([LINES[i], 0, LINES[j]], k * 3); nor[k * 3 + 1] = 1; bed[k] = h + this.heapUp(v); }
    if (miss) return false;          // (its ground is still coming)
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); q.setAttribute('bed', new THREE.BufferAttribute(bed, 1)); q.setIndex(ix);
    const o = this.sheet = new THREE.Mesh(q, sheetMat()); o.name = 'flood'; o.frustumCulled = false; o.receiveShadow = true; o.renderOrder = 0; o.position.set(m.x, this.on.y, m.z); g.root.add(o); return true;
  }
  // he lives there afterwards: the hill stays
  lives() { const f = this.g.flags; return !!f && (f.get('ending.sainik') || f.get('ending')) === 'soldier'; }
  update(dt) {
    if ((this.look -= dt) <= 0) { this.look = 4; this.mid = null; if (!this.hillOn && this.lives()) this.hill(); }
    const o = this.on; if (!o || !(dt > 0)) return; const g = this.g; T.value = (T.value + dt) % 3600;
    if (o.base === null) { const at = g.locF0(o.f.at), h = at && g.world.heightAt(g.sceneOf(at), false); if (h === null || h === undefined) return; o.base = h; this.set(); }
    if (g.runner && g.runner.state === 'stage' && !this.sys.dark) { o.t += dt; this.set(); }
    if (!this.sheet && (this.wait = (this.wait || 0) - dt) <= 0) { this.wait = 0.5; if (o.y > o.base - 0.5) this.build(); }
    if (this.sheet) { this.sheet.position.y = o.y + 0.012 * Math.sin(T.value * 0.8); this.sheet.visible = o.over > -0.6; }
    const cam = g.camera || (g.c && g.c.camera); if (o.f.rain && !this.rain) g.root.add(this.rain = rainLines()); if (this.rain) { this.rain.visible = !!o.f.rain; if (cam) { this.rain.material.uniforms.uCam.value.copy(cam.position); } }
    // a boat that nobody rows lies on the water
    if ((this.ft = (this.ft || 0) - dt) <= 0) { this.ft = 0.12; const B = this.sys.boat; for (const x of g.props.values()) { if (!FLOATS.test(x.model || '') || !x.pos || (B && B.on && B.on.boat === x)) continue; const h = g.ground(x.pos), y = o.y - 0.12; if (h !== null && y > h + 0.05 && Math.abs(x.pos.y - y) > 0.015) this.sys.moveThing(x, V(x.pos.x, y, x.pos.z)); } }
    if ((this.ct = (this.ct || 0) - dt) <= 0) { this.ct = 1.5; this.cattle(); }
    if (o.f.beams) this.stream(dt, o);
  }
  // the cattle of the village are driven off before the water is at their knees: none stands in it to the neck (life.js keepOut, which this joins)
  wet(x, z) { const o = this.on; if (!o || o.y === undefined) return false; const h = this.g.world.heightAt(V(x, 0, z), false); return h !== null && h !== undefined && o.y - h > 0.35; }
  cattle() {
    const A = this.g.world.animals; if (!A || !A.keepOut || !A.live) return; if (!A.floods) { const old = A.keepOut; A.floods = true; A.keepOut = (x, z) => old(x, z) || this.wet(x, z); }
    for (const a of A.live.values()) if (this.wet(a.base.x, a.base.z)) { const h = this.g.heroF0(); if (h) A.update(this.g.world, this.g.sceneOf(h.clone())); return; }
  }
  depth(p) { const h = this.g.ground(p); return h === null || h === undefined ? 0 : WATER_Y - h; }
  beam() { const m = this.wood || (this.wood = new THREE.MeshStandardMaterial({ color: 0x4a3423, roughness: 1 })), g = this.log || (this.log = new THREE.CylinderGeometry(0.13, 0.17, 3.1, 7).rotateZ(Math.PI / 2)), o = new THREE.Mesh(g, m); o.castShadow = false; return o; }
  lay(b, hero, first) {
    for (let k = 0; k < 8; k++) { const f = (first ? 14 : 20) + Math.random() * 14, s = (Math.random() * 2 - 1) * 4, p = V(hero.x - FLOW.x * f - FLOW.z * s, 0, hero.z - FLOW.z * f + FLOW.x * s); if (this.depth(p) < 0.45) continue; b.x = p.x; b.z = p.z; b.hit = false; b.yaw = Math.random() * 3; b.o.visible = true; return; } b.o.visible = false; b.x = hero.x - FLOW.x * 25; b.z = hero.z - FLOW.z * 25;
  }
  stream(dt, o) {
    const g = this.g, hero = g.heroF0(); if (g.cine || this.sys.dark) return; const few = o.f.one_if && g.flags && g.flags.get(o.f.one_if), n = Math.min(few ? 1 : o.f.beams, RQ.lite ? 2 : 4); while (this.beams.length < n) { const b = { o: this.beam() }; g.root.add(b.o); this.beams.push(b); this.lay(b, hero, true); }
    if (!this.told && this.depth(hero) > 0.4) { this.told = true; const w = WORDS.beams; g.hud.toast(w[g.hud.lang] || w.en, 3.2); }
    for (const b of this.beams) {
      b.x += FLOW.x * FLOW.mps * dt; b.z += FLOW.z * FLOW.mps * dt; b.yaw += dt * 0.12; const p = V(b.x, 0, b.z), d = this.depth(p); if (d < 0.3) b.o.visible = false; b.o.position.set(b.x, WATER_Y + 0.02 + 0.03 * Math.sin(T.value * 1.6 + b.yaw), b.z); b.o.rotation.y = b.yaw;
      const wx = hero.x - b.x, wz = hero.z - b.z, ax = Math.cos(b.yaw), az = -Math.sin(b.yaw), k = clamp(wx * ax + wz * az, -1.45, 1.45), m = Math.hypot(wx - ax * k, wz - az * k);
      if (b.o.visible && !b.hit && m < 0.62 && this.depth(hero) > 0.3) { b.hit = true; this.sys.hurtHero(6); this.hits = (this.hits || 0) + 1; if (o.f.beam_flag && g.flags) g.flags.set(o.f.beam_flag, true); const w = WORDS.hit; g.hud.toast(w[g.hud.lang] || w.en, 1.8); if (g.feel && g.feel.shake) g.feel.shake(0.2); try { audio.play('hit_wood', { gain: 0.6 }); } catch { /* no sound */ } }
      if (wx * -FLOW.x + wz * -FLOW.z > 14 || !b.o.visible) this.lay(b, hero, false);
    }
  }
  testApi() { const o = this.on; return { on: !!o, over: o ? Math.round((o.over || 0) * 100) / 100 : null, y: o ? o.y : null, sheet: !!this.sheet, beams: this.beams.filter((b) => b.o.visible).length, hits: this.hits || 0, water: WATER_Y }; }
}
