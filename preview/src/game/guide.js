// Guide with the world (docs/design/18-gta-research.md HUD2, CU9; after Ghost of Tsushima's guiding wind and birds and
// Assassin's Creed Odyssey's exploration mode).  The setting is Settings > Guide (src/ui/guidance.js): Path (the gold
// GPS line, the default), Wind or Clues.
//  - Wind (Vayu): a swipe up on the right half of a phone (controls.js: the button 't:gust'), Y on a keyboard or the
//    pad's d-pad up sends a gust: a band of bent grass runs out from the hero the way to go, dry leaves and dust blow
//    that way and the wind is heard.  The way: 25 m along the radar's planned route (round walls, through gates; nav.js)
//    to the way mark or the objective, else the next story mission's place.
//  - Birds (every mode): when the hero comes within 80 m of a hidden thing (a star stone, an animal that leads, the
//    Moon's stone, the wandering suta with an untold tale; curio.js, tales.js) a small flock of mynas lifts off near him,
//    flies to it, circles it once and goes.  One flock at a time, 40 s apart, the same thing again after 5 min.
//  - Smoke (every mode): a pale column of hearth smoke rises over a chance meeting on the road (encounters.js) that has
//    no plume of its own, from its first cue till the hero gets there.
//  - Clues: a short spoken line under the objective (or under the "Next" line in free roam): "North of the ford, past
//    the banyan", made from the named places of game/world/locations.json and the big fig trees of the built tiles; no
//    metres; the radar and the map show a rough circle (radar.js, map.js), the world's beam only when close (game.js).
// Phone-cheap: the leaves are one instanced draw (only during a gust), the grass bends in its own shader (groundlife.js
// uGust, nothing at rest), a flock is one instanced mesh of at most 7 birds, the smoke 9 sprites; the looks for hidden
// things and the clue run twice a second.  Test hooks: testApi() (window.__preview.guide, test_guide.mjs).
import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import { guidance, clueArea } from '../ui/guidance.js';
import { gpsRoute, gpsTarget } from '../ui/radar.js';
import { GW } from '../ui/guide_words.js';
import { STONES, ANIMALS, SECRET } from './curio_spots.js';
import { dull } from '../render/burning.js';
import { GoalCard } from '../ui/goal_card.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (a, b) => a + Math.random() * (b - a);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const r1 = (x) => Math.round(x * 10) / 10;
const kmD = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) * 1000;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V(), _p = V(), _e = new THREE.Euler(0, 0, 0, 'YXZ');

const GUST_S = 3.4, GUST_COOL_S = 1.2, FRONT_MPS = 15;
const BIRD_M = 80, BIRD_MIN_M = 14, BIRD_COOL_S = 40, BIRD_AGAIN_S = 300;
const GOOD = new Set(['ford', 'river', 'gate', 'temple_grove', 'palace', 'stable', 'arena', 'hall']);
const CSS = `
.g-clue { display: none; max-width: min(78vw, 520px); margin: 3px auto 0; font: italic 15px/1.3 Georgia, 'Times New Roman', serif; color: #f3e6c4; text-align: center;
  text-shadow: 0 1px 3px #000, 0 0 10px rgba(0,0,0,0.85); pointer-events: none; }
.g-clue.on { display: block; }
#game-ui.hi .g-clue { font-style: normal; font-family: inherit; }
#game-ui.cine .g-clue { display: none; }
body[data-guidance="clues"] .g-objective .d, body[data-guidance="clues"] .g-next .d { display: none; }
@media (max-height: 430px) { .g-clue { font-size: 13px; max-width: min(56vw, 440px); } }
`;

// ---------------------------------------------------------------- the leaves of a gust: small leaf shapes tumbling, one
// instanced mesh (lit by nothing: flat colours that read on any ground)
function leafGeometry() {
  const p = [0, 0, -0.5, 0.22, 0, -0.1, 0, 0, 0.5, 0, 0, -0.5, 0, 0, 0.5, -0.22, 0, -0.1, 0.22, 0, -0.1, 0.16, 0, 0.25, 0, 0, 0.5, -0.22, 0, -0.1, 0, 0, 0.5, -0.16, 0, 0.25];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}
function makeLeaves(n) {
  const mesh = new THREE.InstancedMesh(leafGeometry(), dull(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), n);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.setColorAt(0, new THREE.Color());
  mesh.frustumCulled = false; mesh.visible = false; mesh.name = 'guide_leaves';
  const list = []; for (let i = 0; i < n; i++) list.push({ p: V(), v: V(), p0: V(), base: 0, delay: 0, age: -1, life: 2.4, size: 0.15, rot: 0, spin: 0, fl: 0, tx: 0, tz: 0 });
  return { pts: mesh, list };
}
// ---------------------------------------------------------------- a myna: two wings in a V and a body, flat and dark
function birdGeometry() {
  const p = [
    0, 0, 0.16, 0, 0, -0.14, -0.34, 0.2, -0.02,          // left wing (tip up: the flap is a scale of y)
    0, 0, -0.14, 0, 0, 0.16, 0.34, 0.2, -0.02,           // right wing
    -0.04, 0, 0.18, 0.04, 0, 0.18, 0, -0.02, -0.2,       // body and tail
  ];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}
let puffTex = null;
function puffTexture() {
  if (puffTex) return puffTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,0.85)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); puffTex = new THREE.CanvasTexture(c); return puffTex;
}
// a column of pale hearth smoke: nine sprites rising and fading in turn (as encounters.js's plume, taller and thinner)
function makeColumn() {
  const grp = new THREE.Group(); grp.name = 'guide_smoke'; const sprites = [];
  for (let i = 0; i < 9; i++) {
    const s = new THREE.Sprite(dull(new THREE.SpriteMaterial({ map: puffTexture(), color: 0x6f6a64, transparent: true, depthWrite: false, opacity: 0, fog: false })));
    s.userData.p = i / 9; grp.add(s); sprites.push(s);
  }
  return { grp, sprites, k: 0, t: 0 };
}
function stepColumn(S, dt, k) {
  for (const s of S.sprites) {
    let p = s.userData.p + dt / 10; if (p > 1) p -= 1; s.userData.p = p;
    s.position.set(p * p * 6 + Math.sin(p * 6 + s.id) * 0.5, 1 + p * 30, Math.cos(p * 5 + s.id) * 0.5);
    const sc = 2 + p * 7; s.scale.set(sc, sc, sc);
    s.material.opacity = Math.sin(p * Math.PI) * 0.62 * k;
  }
}

export function attachGuide(g, h, opts = {}) { const gd = new Guide(g, h, opts); g.guide = gd; g.goalCard = gd.goal = new GoalCard(g, h); if (window.__preview) window.__preview.goal = gd.goal.testApi(); return gd; }

export class Guide {
  constructor(g, h, o) {
    this.g = g; this.h = h; this.world = o.world || g.world; this.state = o.state || h.state; this.ground = o.ground || null; this.phone = !!o.phone;
    this.group = new THREE.Group(); this.group.name = 'guide'; g.root.add(this.group);
    this.t = 0; this.acc = 0;
    // the wind
    this.leaves = makeLeaves(this.phone ? 36 : 60); this.group.add(this.leaves.pts);
    this.gustS = null; this.gustT = -1e9; this.gusts = 0; this.lastGust = null; this.windV = null;
    // the birds (they stay home under a test driver unless ?guide=1 or the test turns them on, as curio's animals do)
    this.birdsOn = !navigator.webdriver || (g.params && g.params.get && g.params.get('guide') === '1');
    this.flock = null; this.birdT = -1e9; this.birdSeen = new Map(); this.flocks = 0; this.lastFlock = null;
    this.birdMesh = new THREE.InstancedMesh(birdGeometry(), new THREE.MeshBasicMaterial({ color: 0x231d18, side: THREE.DoubleSide }), 7);
    this.birdMesh.frustumCulled = false; this.birdMesh.visible = false; this.birdMesh.count = 0; this.birdMesh.name = 'guide_birds'; this.group.add(this.birdMesh);
    // the smoke over a chance meeting
    this.smoke = null; this.smokes = 0;
    // the clue line
    this.clue = { el: null, text: '', key: '', target: null, on: false };
    this.marks = null; this.marksT = -1e9;
    if (!document.getElementById('guide-css')) { const st = document.createElement('style'); st.id = 'guide-css'; st.textContent = CSS; document.head.appendChild(st); }
  }
  lang() { return this.g.hud.lang === 'hi' ? 'hi' : 'en'; }
  w(k) { const W = GW[this.lang()] || GW.en; return W[k] ?? GW.en[k] ?? k; }
  heroKm() { return this.world.toWorldKm(this.state.pos); }
  blocked() {
    const g = this.g, h = this.h;
    return !!(g.inputLocked() || g.coldOpen || (h.c.ui && h.c.ui.mode !== 'play') || h.social.menu || h.wheelOpen || h.satchelOpen || h.shopOpen || (h.patra && h.patra.open));
  }

  // ---------------------------------------------------------------- every frame (hero.update)
  update(dt) {
    this.t += dt; if (this.goal) this.goal.update(dt);
    const inp = this.h.input;
    const swipe = inp.pressed('t:gust');
    if (swipe || inp.pressed('k:KeyY') || inp.pressed('p:12')) this.gust(swipe ? 'swipe' : inp.pressed('p:12') ? 'pad' : 'key');
    if (this.goal && inp.pressed('k:Slash')) this.goal.ask();          // "?" on a keyboard: what do I do? (goal_card.js)
    if (this.gustS) this.stepGust(dt);
    if (this.flock) this.stepFlock(dt);
    this.stepSmoke(dt);
    this.acc += dt; if (this.acc < 0.5) return; this.acc = 0;
    this.slow();
  }
  slow() {
    const mode = guidance();
    if (mode === 'clues') this.updateClue(); else this.showClue(null);
    // Wind: once per save, how to call it (on a phone the swipe, else the key)
    if (mode === 'wind' && !this.blocked() && (gpsTarget() || this.nextKm())) {
      const touch = this.h.input.device === 'touch' || document.body.classList.contains('hero-touch');
      this.g.hud.showHint(this.w(touch ? 'hint_touch' : 'hint_key'), 5, touch ? 'guide_wind_touch' : 'guide_wind_key');
    }
    this.lookForBirds();
  }

  // ================================================================ the wind
  // the way the wind blows ({ x, y } a unit vector, km axes: x east, y north) or null (nowhere to go)
  windDir() {
    const me = this.heroKm();
    let tg = gpsTarget(), via = 'route';
    if (!tg) { const n = this.nextKm(); if (n) { tg = { x: n.x, y: n.y, kind: 'giver' }; via = 'straight'; } }
    if (!tg) return null;
    const distM = kmD(tg, me); if (distM < 6) return null;
    let aim = tg; const rt = via === 'route' ? gpsRoute() : null;
    if (rt && rt.length >= 2 && kmD(rt[rt.length - 1], tg) < 30) {
      let left = 0.025, prev = { x: me.x, y: me.y };
      for (let i = 1; i < rt.length; i++) {
        const seg = Math.hypot(rt[i].x - prev.x, rt[i].y - prev.y);
        if (seg >= left && seg > 1e-9) { const k = left / seg; aim = { x: prev.x + (rt[i].x - prev.x) * k, y: prev.y + (rt[i].y - prev.y) * k }; break; }
        left -= seg; prev = rt[i]; aim = rt[i];
      }
    } else via = 'straight';
    const dx = aim.x - me.x, dy = aim.y - me.y, L = Math.hypot(dx, dy);
    if (L < 1e-7) return null;
    return { x: dx / L, y: dy / L, via, distM, target: { x: tg.x, y: tg.y, kind: tg.kind } };
  }
  gust(src = 'key') {
    const fail = (why) => { this.lastGust = { ok: false, why, src }; return false; };
    if (guidance() !== 'wind') return fail('mode');
    if (this.blocked()) return fail('busy');
    if (this.t - this.gustT < GUST_COOL_S) return fail('cool');
    this.gustT = this.t;
    const w = this.windDir();
    if (!w) { this.g.hud.toast(this.w('still'), 1.6); return fail('none'); }
    const g = this.g, hero = g.heroF0();
    const d = V(w.x, 0, -w.y), side = V(-d.z, 0, d.x);            // F0: x east, z south
    this.gustS = { t: 0, o: hero.clone(), d, side };
    // the leaves: on the ground round the hero, more behind him than ahead; each is picked up as the band passes it
    const L = this.leaves.list; const along = []; let n = 0;
    for (const lf of L) {
      const a = rnd(-6, 9), s = rnd(-9, 9);
      lf.p.copy(hero).addScaledVector(d, a).addScaledVector(side, s);
      const gy = g.ground(lf.p); lf.base = (gy ?? hero.y) + 0.04; lf.p.y = lf.base + rnd(0, 0.25); lf.p0.copy(lf.p);
      lf.delay = Math.max(0, (a + 4) / FRONT_MPS) + rnd(0, 0.15); lf.age = 0; lf.life = rnd(2, 2.8);
      lf.v.set(0, 0, 0); lf.size = rnd(0.28, 0.46); lf.rot = rnd(0, 6.28); lf.spin = rnd(-7, 7); lf.fl = rnd(0, 6.28); lf.sp = rnd(5, 8);
      along.push(a); n++;
    }
    const M = this.leaves.pts, cc = new THREE.Color();
    for (let i = 0; i < L.length; i++) { const r = Math.random(); if (r < 0.4) cc.setRGB(rnd(0.85, 0.95), rnd(0.66, 0.76), 0.28); else if (r < 0.7) cc.setRGB(rnd(0.55, 0.68), rnd(0.32, 0.4), 0.1); else cc.setRGB(rnd(0.36, 0.44), rnd(0.52, 0.6), 0.14); M.setColorAt(i, cc); L[i].tx = rnd(0, 6.28); L[i].tz = rnd(0, 6.28); }      // dry straw, brown, green
    M.instanceColor.needsUpdate = true;
    this.leaves.pts.visible = true;
    // dust off the ground (the feet's dust of groundlife.js), blown the same way
    if (this.ground) for (let i = 0; i < (this.phone ? 8 : 14); i++) {
      _p.copy(hero).addScaledVector(d, rnd(-2, 6)).addScaledVector(side, rnd(-6, 6)); _p.y = (g.ground(_p) ?? hero.y) + 0.15;
      this.ground.blow(g.sceneOf(_p), d.clone().multiplyScalar(rnd(4, 7)).add(V(0, rnd(0.3, 0.8), 0)), rnd(2, 3.2), rnd(1.8, 2.6));
    }
    // the wind heard: the open land's wind, loud for a breath
    const v = audio.play('bed_wind', { gain: 0.7, prio: 2, as: 'guide_gust' });
    if (v) setTimeout(() => audio.stop(v, 0.7), 2400);
    this.gusts++;
    this.lastGust = { ok: true, src, t: r1(this.t), dir: { x: +w.x.toFixed(3), y: +w.y.toFixed(3) }, bearing: Math.round((THREE.MathUtils.radToDeg(Math.atan2(w.x, w.y)) + 360) % 360), via: w.via, distM: Math.round(w.distM), target: w.target, leaves: n };
    return true;
  }
  stepGust(dt) {
    const G = this.gustS, g = this.g; G.t += dt;
    const k = smooth(0, 0.25, G.t) * (1 - smooth(GUST_S - 1, GUST_S, G.t));
    const front = -4 + G.t * FRONT_MPS;
    if (this.ground) { const o = g.sceneOf(G.o); this.ground.gust(o.x, o.z, G.d.x, G.d.z, front, G.t < GUST_S ? 0.9 * k : 0); }
    const L = this.leaves.list, M = this.leaves.pts;
    for (let i = 0; i < L.length; i++) {
      const lf = L[i];
      if (lf.age >= 0 && G.t > lf.delay) {
        lf.age += dt;
        // up with the gust, along it, a flutter across it; then down slowly
        const up = lf.age < 0.6 ? rnd(1.5, 3.2) : -1.2;
        lf.v.x += (G.d.x * lf.sp - lf.v.x) * Math.min(1, dt * 3); lf.v.z += (G.d.z * lf.sp - lf.v.z) * Math.min(1, dt * 3);
        lf.v.y += (up - lf.v.y) * Math.min(1, dt * 2.5);
        lf.fl += dt * 6;
        lf.p.addScaledVector(lf.v, dt).addScaledVector(G.side, Math.sin(lf.fl) * dt * 1.4);
        if (lf.p.y < lf.base) { lf.p.y = lf.base; lf.v.y = 0; }
        lf.rot += lf.spin * dt; lf.tx += lf.spin * 0.7 * dt; lf.tz += lf.spin * 0.4 * dt;      // tumbling in the air
        if (lf.age > lf.life) {
          // spent: while the gust still blows, a new leaf off the ground near the hero (the stream stays in view)
          if (G.t < GUST_S - 0.9) {
            const hero = g.heroF0(); lf.p.copy(hero).addScaledVector(G.d, rnd(-3, 3)).addScaledVector(G.side, rnd(-5, 5));
            lf.base = (g.ground(lf.p) ?? hero.y) + 0.04; lf.p.y = lf.base; lf.p0.copy(lf.p); lf.v.set(0, 0, 0);
            lf.age = 0; lf.delay = G.t + rnd(0, 0.25); lf.life = rnd(1.6, 2.2);
          } else lf.age = -1;
        }
      }
      const a = lf.age < 0 ? 0 : G.t <= lf.delay ? 1 : 1 - smooth(lf.life - 0.6, lf.life, lf.age);
      const flying = lf.age > 0;
      _e.set(flying ? lf.tx : 0, lf.rot, flying ? lf.tz : 0); _q.setFromEuler(_e); const k = lf.size * a; _s.set(k, k, k);
      M.setMatrixAt(i, _m.compose(lf.p, _q, _s));
    }
    M.instanceMatrix.needsUpdate = true;
    if (G.t > GUST_S + 0.2) {
      this.gustS = null; this.leaves.pts.visible = false;
      if (this.ground) this.ground.gust(0, 0, 1, 0, 0, 0);
    }
  }
  // where the leaves went: their mean step from where they lay, along the gust (m) and across it (the test)
  leafDrift() {
    const G = this.gustS; if (!G) return null; let n = 0, al = 0, ac = 0, up = 0;
    for (const lf of this.leaves.list) { if (lf.age < 0.3) continue; _p.copy(lf.p).sub(lf.p0); al += _p.dot(G.d); ac += _p.dot(G.side); up += _p.y; n++; }
    return n ? { n, along: r1(al / n), across: r1(ac / n), up: r1(up / n), t: r1(G.t) } : { n: 0, t: r1(G.t) };
  }

  // ================================================================ the birds
  // the hidden things near: { key, x, y (km), kind }
  hiddenThings() {
    const g = this.g, out = [], c = g.curio, hr = g.hour ?? 12;
    if (c) {
      STONES.forEach((s, i) => { if (!c.found(i)) out.push({ key: 's' + i, x: s.at[0], y: s.at[1], kind: 'stone' }); });
      for (const a of ANIMALS) if (!c.st.a[a.id] && hr >= a.hours[0] && hr < a.hours[1]) out.push({ key: 'a_' + a.id, x: a.path[0][0], y: a.path[0][1], kind: 'animal' });
      if (c.st.x === 1) out.push({ key: 'secret', x: SECRET.at[0], y: SECRET.at[1], kind: 'secret' });
    }
    if (g.mystery) out.push(...g.mystery.hidden());          // a strange thing out now (mystery.js)
    const T = g.tales;
    if (T && T.nextTale && T.nextTale()) {
      const sp = T.spotAt(hr); let k = null; try { k = sp ? T.spotKm(sp) : null; } catch { k = null; }
      if (k) out.push({ key: 'tale:' + sp.loc, x: k.x, y: k.y, kind: 'tale' });
    }
    return out;
  }
  lookForBirds() {
    const g = this.g;
    if (!this.birdsOn || this.flock || this.t - this.birdT < BIRD_COOL_S || this.blocked() || g.runner.busy || (g.heat && g.heat.level > 0)) return;
    const me = this.heroKm(); let best = null;
    for (const th of this.hiddenThings()) {
      const d = kmD(th, me); if (d < BIRD_MIN_M || d > BIRD_M) continue;
      const seen = this.birdSeen.get(th.key); if (seen !== undefined && this.t - seen < BIRD_AGAIN_S) continue;
      if (!best || d < best.d) best = { ...th, d };
    }
    if (best) this.launchFlock(best);
  }
  launchFlock(th) {
    const g = this.g; const hero = g.heroF0();
    const goal = g.onGround(g.kmToF0(th)); const to = goal.clone().sub(hero).setY(0); const D = to.length(); if (D < 1) return false;
    const d = to.divideScalar(D), side = V(-d.z, 0, d.x);
    const start = hero.clone().addScaledVector(d, Math.min(9, D * 0.3)).addScaledVector(side, rnd(-3, 3)); g.onGround(start);
    const n = this.phone ? 5 : 7, birds = [];
    for (let i = 0; i < n; i++) birds.push({ off: V(rnd(-1.4, 1.4), rnd(-0.6, 0.6), rnd(-1.4, 1.4)), ph: rnd(0, 6.28), rate: rnd(15, 20), wob: rnd(0, 6.28), s: rnd(1.5, 1.85) });
    this.flock = { key: th.key, kind: th.kind, t: 0, phase: 'lift', c: start.clone().setY(start.y + 0.3), v: V(), start, goal, d, birds, ang: 0, n, closest: Infinity, circled: 0 };
    this.birdMesh.count = n; this.birdMesh.visible = true;
    this.birdT = this.t; this.birdSeen.set(th.key, this.t); this.flocks++;
    this.lastFlock = { key: th.key, kind: th.kind, at: r1(D), t: r1(this.t) };
    const sp = g.sceneOf(start).add(V(0, 1.5, 0));
    audio.play('mynah', { pos: sp, gain: 0.9, ref: 10, prio: 2, as: 'guide_birds' });
    audio.play('sparrow', { pos: sp, gain: 0.6, ref: 8, prio: 1, delay: 0.35, as: 'guide_birds' });
    return true;
  }
  stepFlock(dt) {
    const F = this.flock; F.t += dt; const c = F.c, gy = F.goal.y + 7;
    const flat = _p.copy(F.goal).sub(c).setY(0); const dist = flat.length(); F.closest = Math.min(F.closest, dist);
    if (F.phase === 'lift') {                                   // up off the ground, a little forward
      c.addScaledVector(F.d, 3 * dt); c.y += 4 * dt; F.v.copy(F.d).multiplyScalar(3).setY(4);
      if (F.t > 1.1) F.phase = 'fly';
    } else if (F.phase === 'fly') {                             // to the thing, at tree height
      const sp = 8.5; flat.normalize(); F.v.set(flat.x * sp, (gy - c.y) * 1.2, flat.z * sp); c.addScaledVector(F.v, dt);
      if (dist < 7 || F.t > 14) { F.phase = 'circle'; F.ang = Math.atan2(c.x - F.goal.x, c.z - F.goal.z); F.circleT = 0; }
    } else if (F.phase === 'circle') {                          // once round it, 7 m out
      F.circleT += dt; F.ang += dt * 1.15;
      const nx = F.goal.x + Math.sin(F.ang) * 7, nz = F.goal.z + Math.cos(F.ang) * 7;
      F.v.set((nx - c.x) / Math.max(dt, 1e-3), (gy - c.y) * 1.2, (nz - c.z) / Math.max(dt, 1e-3)); c.set(nx, c.y + (gy - c.y) * Math.min(1, dt * 1.2), nz);
      F.circled = F.circleT;
      if (F.circleT > 5.5) { F.phase = 'away'; F.awayT = 0; }
    } else {                                                    // up and away the way they came, gone
      F.awayT += dt; F.v.set(F.d.x * 9, 3, F.d.z * 9); c.addScaledVector(F.v, dt);
      if (F.awayT > 3) { this.flock = null; this.birdMesh.visible = false; this.birdMesh.count = 0; this.lastFlock.closest = r1(F.closest); this.lastFlock.circled = r1(F.circled); return; }
    }
    const yaw = Math.atan2(F.v.x, F.v.z), pitch = -Math.atan2(F.v.y, Math.hypot(F.v.x, F.v.z)) * 0.5;
    const fade = F.phase === 'away' ? 1 - smooth(1.8, 3, F.awayT) : 1;
    F.birds.forEach((b, i) => {
      b.ph += dt * b.rate; b.wob += dt * 1.7;
      _p.copy(c).add(b.off).add(_s.set(Math.sin(b.wob) * 0.5, Math.sin(b.wob * 1.3) * 0.3, Math.cos(b.wob) * 0.5));
      _e.set(pitch, yaw, Math.sin(b.wob) * 0.25); _q.setFromEuler(_e);
      const k = b.s * fade, flap = F.phase === 'circle' && Math.sin(b.ph * 0.25) > 0.6 ? 0.25 : Math.sin(b.ph);     // a glide now and then on the round
      _s.set(k, k * flap, k);
      this.birdMesh.setMatrixAt(i, _m.compose(_p, _q, _s));
    });
    this.birdMesh.instanceMatrix.needsUpdate = true;
  }

  // ================================================================ the smoke over a chance meeting
  stepSmoke(dt) {
    const E = this.g.encounters, L = E && E.live;
    const want = !!(L && !L.plume && L.phase === 'cue' && !L.met);
    if (want && (!this.smoke || this.smoke.L !== L)) {
      this.dropSmoke();
      const S = this.smoke = makeColumn(); S.L = L; S.id = L.id;
      S.grp.position.copy(E.local(L, [4, -5])); this.group.add(S.grp); this.smokes++;
    }
    const S = this.smoke; if (!S) return;
    const on = want && S.L === L;
    S.k = Math.min(1, Math.max(0, S.k + (on ? dt / 3 : -dt / 5)));
    const d = Math.hypot(S.grp.position.x - this.g.heroF0().x, S.grp.position.z - this.g.heroF0().z);
    S.near = d; stepColumn(S, dt, S.k * smooth(8, 24, d));
    if (!on && S.k <= 0) this.dropSmoke();
  }
  dropSmoke() { const S = this.smoke; if (!S) return; this.group.remove(S.grp); for (const s of S.sprites) s.material.dispose(); this.smoke = null; }

  // ================================================================ the clues
  // the next story mission's place (the "Next" line of free roam), km or null
  nextKm() {
    const g = this.g, cam = g.campaign; if (!cam) return null;
    const nx = !g.runner.busy && !g.endingRunning ? cam.next() : null; const def = nx && cam.defs.get(nx.id);
    return def ? g.location(def.trigger?.location ?? def.giver?.location) : null;
  }
  // what the clue is about: the objective, else the next story mission (while its line shows)
  clueTarget() {
    const g = this.g, hud = g.hud;
    if (hud.render.objective) for (const b of hud.blips.values()) if (b.kind === 'objective' || b.kind === 'area') { const p = g.blipPos(b); if (p) return { x: p.x, y: p.y, kind: b.kind, line: 'objective' }; }
    if (hud.nextBox && hud.nextBox.classList.contains('on')) { const p = this.nextKm(); if (p) return { x: p.x, y: p.y, kind: 'giver', line: 'next' }; }
    return null;
  }
  updateClue() {
    const tg = this.g.cine ? null : this.clueTarget(); this.clue.target = tg;
    if (!tg) { this.showClue(null); return; }
    const me = this.heroKm(), lang = this.lang();
    // made again when the target moves 5 m or the hero 40 m (the "past ..." part changes on the way)
    const key = `${lang}|${Math.round(tg.x * 200)}|${Math.round(tg.y * 200)}|${Math.round(me.x * 25)}|${Math.round(me.y * 25)}`;
    if (key !== this.clue.key) { this.clue.key = key; this.clue.text = this.clueText(tg, me, lang); }
    this.showClue(this.clue.text);
  }
  showClue(text) {
    const hud = this.g.hud;
    let el = this.clue.el;
    if (!el && text) { el = this.clue.el = document.createElement('div'); el.className = 'g-clue'; el.dataset.ui = 'clue'; }
    if (!el) return;
    if (el.parentNode !== hud.top || el.previousSibling !== hud.objBox) hud.objBox.after(el);
    const t = text ? `“${text}”` : '';
    if (el.textContent !== t) el.textContent = t;
    el.classList.toggle('on', !!text); this.clue.on = !!text;
  }
  // the named places of the world that can be resolved (locations.json; settlement places once their tile is in)
  landmarks() {
    const g = this.g;
    if (this.marks && (this.marks.full || this.t - this.marksT < 15)) return this.marks.list;
    const list = []; let missing = 0;
    if (g.locs) for (const [id, l] of g.locs) {
      if (!l.name || !l.name.en || l.people) continue;          // (a spot for a mission's people is no landmark: "at the women of the market")
      let k = null; try { k = g.rawLocation(id, 0); } catch { k = null; }
      if (k) list.push({ id, x: k.x, y: k.y, kind: l.kind, name: l.name }); else missing++;
    }
    this.marks = { list, full: missing === 0 }; this.marksT = this.t;
    return list;
  }
  // the word for a place: its own name when short (three words at most), else the word of its kind, else null
  markWord(m, lang) {
    const W = GW[lang] || GW.en;
    if (m.kind === 'tree') return W.banyan;
    const n = (m.name && (m.name[lang] || m.name.en)) || '';
    if (n && !/[()]/.test(n) && n.split(/\s+/).length <= 3) return lang === 'en' ? n.replace(/^The /, 'the ') : n;
    return W.kinds[m.kind] || null;
  }
  // the big fig trees (banyans) of the built tiles near the line from a to b (km): { x, y, kind: 'tree' }
  banyansNear(a, b, pad) {
    const out = [], minX = Math.min(a.x, b.x) - pad, maxX = Math.max(a.x, b.x) + pad, minY = Math.min(a.y, b.y) - pad, maxY = Math.max(a.y, b.y) + pad;
    for (const e of this.world.tiles.values()) {
      const t = e.tile; if (!e.place || t.x > maxX || t.x + 1 < minX || t.y > maxY || t.y + 1 < minY) continue;
      for (const tr of e.place.trees || []) {
        if (tr.model !== 1 || (tr.size || 1) < 1.05) continue;
        const x = t.x + tr.pos[0] / 1000, y = t.y + tr.pos[1] / 1000;
        if (x >= minX && x <= maxX && y >= minY && y <= maxY) out.push({ x, y, kind: 'tree', size: tr.size || 1 });
      }
    }
    return out;
  }
  // "North of the ford, past the banyan": where T is (km) as said to someone at H (km), in the language
  clueText(T, H, lang = 'en') {
    const W = GW[lang] || GW.en;
    const dir8 = (a, b) => Math.round(((Math.atan2(b.x - a.x, b.y - a.y) * 180 / Math.PI + 360) % 360) / 45) % 8;
    const fill = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k] ?? '');
    const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    const dM = kmD(T, H), dirs = W.dirs;
    if (dM < 50) return cap(fill(W.close, { d: dirs[dir8(H, T)] }));
    const marks = this.landmarks();
    // the place it is near: the nearest named place 30-350 m from it (the river, a gate, a shrine first)
    let A = null;
    for (const m of marks) {
      const d = kmD(m, T); if (d < 30 || d > 350) continue;
      const word = this.markWord(m, lang); if (!word) continue;
      const sc = d * (GOOD.has(m.kind) ? 1 : 1.4); if (!A || sc < A.sc) A = { m, sc, word };
    }
    // a thing on the way: between a fifth and four fifths of the way, near the line
    let B = null;
    if (dM > 90) {
      const ux = (T.x - H.x) / (dM / 1000), uy = (T.y - H.y) / (dM / 1000), lim = Math.max(18, dM * 0.2);
      const cands = [...marks.filter((m) => !A || m !== A.m), ...this.banyansNear(H, T, lim / 1000)];
      for (const m of cands) {
        const rx = (m.x - H.x) * 1000, ry = (m.y - H.y) * 1000; const along = rx * ux + ry * uy, lat = Math.abs(rx * uy - ry * ux);
        if (along < dM * 0.2 || along > dM * 0.8 || lat > lim) continue;
        const word = this.markWord(m, lang); if (!word || (A && word === A.word)) continue;
        const sc = lat + (m.kind === 'tree' ? 0 : 6); if (!B || sc < B.sc) B = { m, sc, word };
      }
    }
    const one = A ? fill(W.of, { D: cap(dirs[dir8(A.m, T)]), d: dirs[dir8(A.m, T)], a: A.word }) : fill(dM > 600 ? W.far : W.near, { d: dirs[dir8(H, T)] });
    const k = B && B.m.kind;
    const two = B ? fill(k === 'ford' || k === 'river' ? W.across : k === 'gate' ? W.through : W.past, { b: B.word }) : '';
    return cap(two ? `${one}, ${two}` : one);
  }

  // ================================================================ the test hooks (window.__preview.guide)
  testApi() {
    const G = this, g = this.g;
    return {
      mode: () => guidance(),
      gust: (src) => G.gust(src || 'test'),
      lastGust: () => (G.lastGust ? JSON.parse(JSON.stringify(G.lastGust)) : null),
      cool: () => Math.max(0, GUST_COOL_S - (G.t - G.gustT)),        // the game seconds till the next gust may blow
      gusting: () => (G.gustS ? { t: r1(G.gustS.t), drift: G.leafDrift(), visible: G.leaves.pts.visible } : null),
      wind: () => G.windDir(),
      grass: () => { if (!G.ground) return null; const u = G.ground.mats.grass.userData.uniforms.uGust.value; return { x: +u.x.toFixed(3), z: +u.y.toFixed(3), k: +u.z.toFixed(3), front: r1(u.w) }; },
      birds: (on) => { if (on !== undefined) G.birdsOn = !!on; return G.birdsOn; },
      hidden: () => { const me = G.heroKm(); return G.hiddenThings().map((t) => ({ ...t, d: Math.round(kmD(t, me)) })).sort((a, b) => a.d - b.d); },
      // a new flock now (its thing's key) or null; one in the air already: null
      look: () => { const f0 = G.flock; G.birdT = -1e9; G.lookForBirds(); return G.flock && G.flock !== f0 ? G.flock.key : null; },
      endFlock: () => { if (G.flock) { G.flock = null; G.birdMesh.visible = false; G.birdMesh.count = 0; } },
      flock: () => { const F = G.flock; if (!F) return null; const c = g.f0ToKm(F.c); return { key: F.key, kind: F.kind, phase: F.phase, n: F.n, t: r1(F.t), x: c.x, y: c.y, up: r1(F.c.y - F.start.y), toGoal: r1(Math.hypot(F.goal.x - F.c.x, F.goal.z - F.c.z)), closest: r1(F.closest), visible: G.birdMesh.visible, count: G.birdMesh.count }; },
      lastFlock: () => (G.lastFlock ? { ...G.lastFlock } : null), flocks: () => G.flocks,
      forget: () => { G.birdSeen.clear(); G.birdT = -1e9; },
      // the bird's eye: the flock's middle in the scene (the pictures)
      flockScene: () => (G.flock ? (({ x, y, z }) => ({ x, y, z }))(g.sceneOf(G.flock.c)) : null),
      smoke: () => (G.smoke ? { id: G.smoke.id, k: +G.smoke.k.toFixed(2), near: r1(G.smoke.near || 0), km: g.f0ToKm(G.smoke.grp.position), sprites: G.smoke.sprites.length } : null), smokes: () => G.smokes,
      clue: () => ({ text: G.clue.text, on: G.clue.on, target: G.clue.target, shown: !!(G.clue.el && G.clue.el.checkVisibility && G.clue.el.checkVisibility()) }),
      clueFor: (tx, ty, hx, hy, lang) => G.clueText({ x: tx, y: ty }, { x: hx, y: hy }, lang || 'en'),
      marks: () => G.landmarks().length,
      area: (kind, x, y) => clueArea(kind, { x, y }, G.heroKm()),
      marker: (id) => g.markers.has(id),
      nextKm: () => G.nextKm(),
      step: () => { G.acc = 1; G.update(0); },
    };
  }
}
