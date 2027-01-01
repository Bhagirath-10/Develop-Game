// The big moments of "The Fall of Kampilya" (docs/design/26-big-missions.md, 5.4), asked for with plain params of a goal; the C#
// runtime needs none of them, a mission without them pays nothing:
//   carts   (defend)    things on several sides that raiders want to burn: { "wave": "<the defeat goal>", "list": [{ "prop", "flag",
//           name, at }] }.  One or two of the wave at a time run to a cart with a torch, whoever is struck or meets him fights.  A cart burns
//           BURN_S ("slow_flag": SLOW_S when it is set, straw that was wetted); stand beside it DOUSE_S and the fire is out.  Burnt down, its flag is set and the black frame stays.  No goal fails by it.
//   fires   (any goal)  the camp fires of a whole army in the dark: { "at": loc, "n": 200 }, gone with the stage.
//   gate    (any goal)  the wooden gate of a town: { "at": loc, "state": "falls" | "shut" | "opens" | "breaks", "seconds": 40 }.
//           falls: it hangs in the arch, sinks in jerks to where a car still passes, and in the last second it strikes the ground.  He who is
//           through hears it fall behind him.  shut: nobody passes.  opens: it goes up as a wait of the stage goes on.  breaks: it stays
//           shut while the goal runs (somebody strikes it) and lies in pieces when the goal is done.
//   drum    (any goal)  the great drum beats while the goal runs: { "every_s": 1.5, "to_s": 0.7 }, faster and faster.
//   turn    (any goal)  our own men turn and run past him to a place: { "n": 6, "to": loc, "cars": [ids] }.
//   banner  (defeat)    he carries the banner of his house on his back: { "who": id, "hp": his health, "hp_hard": on Hard, "plain": true: his health alone, no banner }.
//   lend    (defeat)    he who carries no bow has one for this fight: { "arrows": 14 }.
//   line    (defend, defeat)  men who stand and fight beside him: { "at": loc, "always": 1, "carts": [flags of the lost carts], "each": 4,
//           "with": [ids of men of the mission who fight too], "model", "npc" }.  For each cart that was not lost `each` men (a phone draws fewer, and each of them strikes for more).
// Cost: a fire 1 draw call, the gate 1 (its wheel 2), a man the page's own; at most two fires and one gate at once.
import * as THREE from 'three';
import { RQ } from '../render/quality.js';
import { audio } from '../audio/audio.js';
import { makeFire } from './big_scenes.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), len2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), isSet = (v) => v === true || v === 1 || v === 'true';
export const SLOW_S = 58, BURN_S = 26, DOUSE_S = 2.2, LIGHT_S = 3.2, TOP = 10.3, NEAR_M = 3.6, TORCH_EVERY_S = 7, FREE_M = 3.1;
export const SAY = {
  runs: { en: 'A torch at the # cart!', hi: '# गाड़ी पर मशाल!' }, burns: { en: 'The # cart burns! Stand by it. Put it out!', hi: '# गाड़ी जल रही है! पास खड़े होकर आग बुझाइए!' },
  out: { en: 'The fire is out!', hi: 'आग बुझ गई!' }, lost: { en: 'The # cart is lost.', hi: '# गाड़ी जल गई।' },
  safe: { en: '# of 3 carts stand', hi: '3 में से # गाड़ियाँ बचीं' }, fire: { en: 'FIRE: the # cart!', hi: 'आग: # गाड़ी!' }, behind: { en: 'It is shut behind you!', hi: 'द्वार आपके पीछे बंद हुआ!' },
};
export const CART = { well: { en: 'well', hi: 'कुएँ वाली' }, road: { en: 'road', hi: 'सड़क वाली' }, trees: { en: 'tree', hi: 'पेड़ों वाली' } };
// (other things than carts, "what": "stack": the ricks of straw of The Barley Wall)
export const WHAT = { stack: { en: [['carts', 'stacks'], ['cart', 'stack']], hi: [['गाड़ियाँ', 'ढेरियाँ'], ['गाड़ी', 'ढेरी']] } };
export const inWords = (t, lang, what) => (WHAT[what] ? WHAT[what][lang === 'hi' ? 'hi' : 'en'].reduce((s, [a, b]) => s.replaceAll(a, b), t) : t);
export const say = (k, lang, x) => (SAY[k][lang] || SAY[k].en).replace('#', typeof x === 'object' && x ? x[lang] || x.en : x);

// ---------------------------------------------------------------- the rules, without a picture (preview/test_kampilya.mjs)
// how high the gate's foot hangs after t of T seconds (m over the ground): down in jerks to where a car and its driver still pass, and
// only in the last second to the ground
export function gateFoot(t, T, open = 7.2) {
  if (t >= T) return 0; if (t > T - 1) return FREE_M * (T - t); const k = Math.max(0, t) / (T - 1), n = 6, s = Math.min(n, Math.floor(k * n) + Math.min(1, ((k * n) % 1) * 5)); return open - (open - FREE_M) * (s / n);
}
// the drum: seconds to the next stroke
export const beatS = (c, t, T) => { const a = c.every_s || 1.5, b = c.to_s || a; return a + (b - a) * Math.min(1, Math.max(0, t / (T || 40))); };
// how many men with torches go to the carts at once
export const torches = (diff) => (diff === 'hard' ? 2 : 1);
// men who stand for each cart, and how often each strikes: the same strength in all, on every phone
export const menFor = (each, few, fewer) => { const n = fewer ? Math.min(each, 1) : few ? Math.min(each, 2) : each; return { n, every: 9 * n / each }; };
// a cart that burns: seconds that are left, and what he has put out
export function burning(c, dt, near) { if (near) { c.wet += dt; if (c.wet >= DOUSE_S) return 'out'; return 'burns'; } c.wet = Math.max(0, c.wet - dt * 0.3); c.left -= dt; return c.left <= 0 ? 'lost' : 'burns'; }

export class Kampilya {
  constructor(sys) {
    this.sys = sys; this.g = sys.g; this.C = this.G = this.D = this.T = this.L = this.Y = this.B = null; this.old = []; this.log = []; const b = this.g.bus;
    b.on('ObjectiveStarted', (e) => this.begin(e.def)); b.on('ObjectiveCompleted', (e) => this.end(e.objectiveId, true)); b.on('ObjectiveEnded', (e) => this.end(e.objectiveId, false));
    b.on('StageStarted', () => { this.indoors(); this.wantBanner(); const s = this.ctx && this.ctx.stage, d = s && (s.objectives || []).find((o) => o.params && o.params.gate && o.params.gate.state === 'falls'); if (d) { this.gate(d, d.params.gate); if (this.G) { this.G.pre = 0; this.G.foot = TOP; this.pose(this.G); } } });
    for (const k of ['MissionEnded', 'MissionRetry', 'MissionSkipped']) b.on(k, () => { this.clear(); this.indoors(k === 'MissionEnded'); });
  }
  get lang() { return this.g.hud && this.g.hud.lang === 'hi' ? 'hi' : 'en'; }
  get ctx() { return this.sys.ctx; }
  said(k, lang, x) { return inWords(say(k, lang, x), lang, this.C && this.C.c.what); }
  toast(k, x, s = 2.4) { this.log.push(this.said(k, 'en', x)); if (this.g.hud && this.g.hud.toast) this.g.hud.toast(this.said(k, this.lang, x), s); }
  sound(id, o) { try { audio.play(id, o); } catch { /* no sound */ } }
  goal(id) { const r = this.g.runner; return (r && r.tracker && r.tracker.active.find((o) => o.def.id === id)) || null; }
  begin(d) {
    const p = d && d.params; if (!p) return;
    if (p.carts) this.carts(d, p.carts); if (p.gate) this.gate(d, p.gate); if (p.line) this.line(d, p.line);
    if (p.fires) this.fires(d, p.fires); if (p.drum) this.D = { id: d.id, c: p.drum, t: 0, next: 0, T: (p.gate && p.gate.seconds) || 40 };
    if (p.turn) this.turn(d, p.turn); if (p.lend) this.B = { id: d.id, n: p.lend.arrows || 14, on: false };
  }
  end(id, done) {
    if (this.B && this.B.id === id) this.unlend(); if (this.C && this.C.id === id) this.endCarts(); if (this.D && this.D.id === id) this.D = null; if (this.L && this.L.id === id && !done) this.dropLine();
    if (this.G && this.G.id === id) { const G = this.G; this.G.id = null; if (done && G.state === 'falls') { G.t = Math.max(G.t, G.T - 0.6); G.slam = true; } else if (done && G.state === 'breaks') this.shatter(); else if (done && G.state === 'opens') G.up = true; }
  }
  clear() {
    this.unlend(); if (this.C) this.endCarts(); this.D = null; this.dropLine(); this.dropTurn(); this.dropGate(); this.dropFires(); for (const o of this.old) if (o.parent) o.parent.remove(o); this.old = [];
  }

  // ---------------------------------------------------------------- the three carts
  carts(d, c) {
    if (this.C) this.endCarts(); const T = c.slow_flag && isSet(this.ctx.getFlag(c.slow_flag)) ? SLOW_S : BURN_S, list = (c.list || []).map((x) => { const p = this.sys.entities(x.prop)[0], at = p ? p.pos : this.g.locF0(x.at); return at && { ...x, p, at, name: x.name && x.name.en ? x.name : CART[x.name] || CART.road, lost: isSet(this.ctx.getFlag(x.flag)), left: T, wet: 0, fire: null, by: null }; }).filter(Boolean);
    this.C = { id: d.id, c, T, list, wait: 5, men: new Set() }; for (const x of list) if (x.lost) this.black(x);
  }
  // burnt down: the thing goes, a black frame and a little smoke stay
  black(x) { if (x.p && x.p.obj) x.p.obj.visible = false; if (this.old.some((o) => o.position.distanceTo(x.at) < 1)) return; const o = this.C && this.C.c.what ? ashes() : burnt(); o.position.copy(x.at); this.g.root.add(o); this.old.push(o); }
  endCarts() { const C = this.C; this.C = null; for (const n of C.men) { n.ai = null; n.torch = false; } for (const x of C.list) if (x.fire) this.g.root.remove(x.fire); const o = this.goal(C.id); if (o) o.note = undefined; }
  wave() { const C = this.C, d = this.ctx.stage && (this.ctx.stage.objectives || []).find((o) => o.id === C.c.wave); return d ? this.sys.defeatEntities(d).filter((n) => !n.down && !n.dead && !n.gone && n.loaded !== false && !n.waits) : []; }
  tickCarts(dt) {
    const C = this.C, hero = this.g.heroF0(), t = this.sys.fights && this.sys.fights.on.get(C.c.wave), diff = (this.tac() || {}).diff;
    // (who runs to a cart is not "stuck" because he does not come nearer to the player)
    if (t) for (const m of t.men) if (m.x.torch) { m.stuck = 0; m.best = null; }
    C.wait -= dt; for (const n of [...C.men]) if (n.gone || n.down || n.dead || !n.torch) { C.men.delete(n); if (n.ai && !n.gone) n.ai = null; }
    if (C.wait <= 0 && C.men.size < torches(diff)) {
      const free = C.list.filter((x) => !x.lost && !x.fire && !x.by); C.wait = 1;
      if (free.length) { const men = this.wave().filter((n) => !n.torch && !n.hurt && len2(n.pos, hero) > 6 && len2(n.pos, hero) < 90 && !(n.role && n.role.mount === 'chariot')); let best = null, bd = 1e9; for (const n of men) for (const x of free) { const m = len2(n.pos, x.at) - len2(hero, x.at) * 0.4; if (m < bd) { bd = m; best = [n, x]; } } if (best) { this.send(best[0], best[1]); C.wait = TORCH_EVERY_S; } }
    }
    let up = 0, hot = null;
    for (const x of C.list) {
      if (x.lost) continue; if (x.fire) { const near = len2(hero, x.at) < NEAR_M, r = burning(x, dt, near), k = 1 - x.left / C.T; hot = x; x.fire.scale.setScalar((0.5 + 0.7 * Math.min(1, k * 2)) * (1 - 0.6 * Math.min(1, x.wet / DOUSE_S)));
        if (near && !x.told) { x.told = true; const h = this.g.c && this.g.c.heroControls; if (h && h.heroGesture && (this.g.state.speed || 0) < 0.6) h.heroGesture('work_tend', DOUSE_S); }
        if (r === 'out') { this.g.root.remove(x.fire); x.fire = null; x.wet = 0; x.left = C.T; x.told = false; hot = null; this.toast('out'); this.sound('hit_ground', { gain: 0.6 }); }
        else if (r === 'lost') { this.g.root.remove(x.fire); x.fire = null; x.lost = true; this.ctx.setFlag(x.flag, true); this.black(x); this.toast('lost', x.name, 3); this.sound('hit_wood', { gain: 1, rate: 0.6 }); continue; } }
      up++;
    }
    const o = this.goal(C.id); if (o) { const f = (l) => (hot ? this.said('fire', l, hot.name) : this.said('safe', l, up)); if (!o.note || o.note.en !== f('en')) o.note = { en: f('en'), hi: f('hi') }; }
  }
  // the mark of the goal (systems.js markOf): at the cart that burns, else at the man who runs to one with a torch
  markOf(d) { const C = this.C, g = this.g; if (!C || C.id !== d.id) return null; const at = this.hot; if (at) return { key: `cart ${C.list.findIndex((x) => x.at === at)}`, pos: g.f0ToKm(at) }; const n = [...C.men].find((x) => x.torch && !x.gone && !x.down); return n ? { key: n.id, pos: g.f0ToKm(n.pos), follow: n.id } : null; }
  // a battle in the streets of this town (acts 2 and 3): its people are in their houses, the stalls are covered (city_life.js, city_market.js, townlife.js)
  get empty() { const c = this.ctx, b = c && c.def && c.def.big; return !!(b && b.id === 'fall_of_kampilya' && b.act > 1); }
  indoors(over = false) { const t = this.g.townlife; if (!t || !t.setQuiet) return; if (this.empty && !over) { if (this.wasQuiet == null) this.wasQuiet = t.quiet || 0; t.setQuiet(1); } else if (this.wasQuiet != null) { t.setQuiet(this.wasQuiet); this.wasQuiet = null; } }
  // where a cart burns now
  get hot() { const x = this.C && this.C.list.find((q) => q.fire && !q.lost); return x ? x.at : null; }
  tac() { const h = this.g.c && this.g.c.heroControls; return (h && h.tactics) || null; }
  send(n, x) {
    n.torch = true; x.by = n; n.comes = null; this.C.men.add(n); let t = 0, told = false; const T = this.tac(); if (T && n.tac) { T.release(n); n.tac.engaged = false; }
    const stop = () => { n.torch = false; n.ai = null; n.faceTarget = null; if (x.by === n) x.by = null; if (T) (n.tac || T.init(n)).alerted = true; return false; };
    n.ai = (_, hero, dt) => {
      if (!this.C || !n.torch || n.hurt || x.lost || x.fire || n.down) return stop(); const at = x.at, m = len2(n.pos, at), h = len2(n.pos, hero); if (h < 2.6) return stop();
      if (!told && m < 22) { told = true; this.toast('runs', x.name); this.sound('shout_halt', { gain: 0.5 }); }
      if (m > 2.7) { this.sys.step(n, at, dt, n.mountObj ? 6 : 3.3, 2.3); return true; }
      n.speed = 0; n.faceTarget = at.clone(); if (!t && this.g.acting) this.g.acting.perform(n.id, 'hold_torch', { seconds: LIGHT_S }); t += dt; if (t < LIGHT_S) return true;
      x.fire = makeFire([[0, 1.1, 0, 1.1, 1.3, 2.4, 1]], { flames: 34, smoke: 12, sparks: 14, rise: 12, glow: [[0, 0, 6]] }); x.fire.position.copy(at); x.left = this.C.T; x.wet = 0; this.g.root.add(x.fire); this.toast('burns', x.name, 3.2); this.sound('arrow_whoosh', { gain: 0.8, rate: 0.6 }); return stop();
    };
  }

  // the fires of a whole camp in the dark, one draw call: they flicker a little, each for itself
  fires(d, c) {
    const at = this.g.locF0(c.at); if (!at || this.Y) return; const n = c.n || 200, p = new Float32Array(n * 3); let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) { const a = r() * 6.283, m = 46 + Math.sqrt(r()) * 190, q = this.g.onGround(V(at.x + Math.sin(a) * m, 0, at.z + Math.cos(a) * m)); p.set([q.x - at.x, q.y - at.y + 0.5, q.z - at.z], i * 3); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); const M = new THREE.PointsMaterial({ map: spot(), size: 2.4, color: 0xffa24a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false }), o = new THREE.Points(G, M); o.name = 'camp_fires'; o.position.copy(at); this.g.root.add(o); this.Y = { o, stage: this.ctx.stage, t: 0 };
  }
  dropFires() { if (!this.Y) return; this.g.root.remove(this.Y.o); this.Y.o.geometry.dispose(); this.Y.o.material.dispose(); this.Y = null; }

  // ---------------------------------------------------------------- the gate
  gate(d, c) {
    const at = this.g.locF0(c.at); if (!at) return; let G = this.G;
    if (!G || G.at !== c.at || G.state === 'broken') { this.dropGate(); const o = gateMesh(), out = this.outward(at); o.position.copy(at); o.rotation.y = Math.atan2(out.x, out.z); this.g.root.add(o); G = this.G = { o, at: c.at, p: at.clone(), n: out, y: at.y }; }
    Object.assign(G, { id: d.id, d, state: c.state || 'shut', T: Number(c.seconds) || 40, t: 0, slam: false, up: false, by: c.by || null, hit: 2.5 }); G.pre = null; G.foot = G.state === 'falls' ? gateFoot(0, G.T) : 0; this.pose(G);
    if (G.state === 'opens' && !G.wheel) { const [post, turns] = windlass(), side = V(G.n.z, 0, -G.n.x); post.position.copy(at).addScaledVector(G.n, 10.3).addScaledVector(side, 5.7); this.g.onGround(post.position); post.rotation.y = G.o.rotation.y; this.g.root.add(post); G.wheel = post; G.turns = turns; }          // (the wheel he turns: beside the way, at the wall)
  }
  // out of the town: away from its middle (the walls of a town stand square to the sky)
  outward(at) { const c = this.g.locF0('loc_kampilya') || V(), w = V(at.x - c.x, 0, at.z - c.z); return Math.abs(w.x) > Math.abs(w.z) ? V(Math.sign(w.x), 0, 0) : V(0, 0, Math.sign(w.z)); }
  // what is over the arch is hidden in the wall
  pose(G) { G.o.position.y = G.y + G.foot; G.o.scale.y = Math.max(0.02, (TOP - G.foot) / TOP); }
  // (while the camera shows it: it drops out of the arch and catches on its ropes)
  tickPre(dt) { const G = this.G, was = G.foot; G.pre += dt; const k = Math.max(0, G.pre - 0.9); G.foot = Math.max(7.2, TOP - 9 * k * k); this.pose(G); if (was > 7.2 && G.foot === 7.2) { this.sound('hit_wood', { gain: 1.5, rate: 0.42 }); this.sound('hit_ground', { gain: 1, rate: 0.5 }); if (this.g.feel && this.g.feel.shake) this.g.feel.shake(0.18); } }
  dropGate() { if (!this.G) return; this.g.root.remove(this.G.o); if (this.G.wheel) this.g.root.remove(this.G.wheel); this.G = null; }
  shatter() {
    const G = this.G; G.state = 'broken'; G.foot = 0; G.fall = 0; this.sound('hit_wood', { gain: 1.6, rate: 0.4 }); this.sound('hit_ground', { gain: 1.4, rate: 0.5 }); if (this.g.feel && this.g.feel.shake) this.g.feel.shake(0.35);
  }
  tickGate(dt) {
    const G = this.G, hero = this.g.heroF0(); G.t += dt; const was = G.foot;
    if (G.state === 'falls') {
      G.foot = gateFoot(G.t, G.T); if (Math.floor(was * 1.5) !== Math.floor(G.foot * 1.5) && G.foot > FREE_M - 0.1) this.sound('hit_wood', { pos: this.g.sceneOf(G.p), gain: 1.2, rate: 0.5, ref: 25 });
      if (was > 0 && G.foot === 0) { this.sound('hit_ground', { gain: 1.6, rate: 0.45 }); this.sound('hit_wood', { gain: 1.4, rate: 0.4 }); if (this.g.feel && this.g.feel.shake) this.g.feel.shake(0.4); if (G.slam) this.toast('behind', '', 2.6); }
    } else if (G.state === 'opens') { const o = G.id && this.goal(G.id), need = o ? o.durationS : 0; if (o && need > 0) G.foot = 4.6 * Math.min(1, (o.counted || 0) / need); if (G.up) G.foot = Math.min(8.6, G.foot + dt * 2.5); if (G.turns) G.turns.rotation.x = -G.foot * 1.6; if (Math.floor(was * 2) !== Math.floor(G.foot * 2)) this.sound('hit_wood', { pos: this.g.sceneOf(G.p), gain: 0.7, rate: 0.7, ref: 12 }); }
    else if (G.state === 'breaks') {
      // Bhima (by) goes to it and strikes: it shakes at each blow
      const n = G.by && this.sys.entities(G.by)[0]; if (n && !n.down) { const post = G.p.clone().addScaledVector(G.n, 1.7); if (!n.ai) n.ai = (x, h, s) => { if (!this.G || this.G.state !== 'breaks') { x.ai = null; return false; } if (len2(x.pos, post) > 0.5) { this.sys.step(x, this.g.onGround(post.clone()), s, 4, 0.3); return true; } x.speed = 0; x.faceTarget = G.p.clone(); return true; };
        G.hit -= dt; if (len2(n.pos, post) < 1.2 && G.hit <= 0.55 && !G.swing) { G.swing = true; if (this.g.acting) this.g.acting.perform(n.id, 'fight', { seconds: 1.3 }); } if (G.hit <= 0) { G.hit = 3.2; if (G.swing) { G.shook = 0.5; this.sound('hit_wood', { pos: this.g.sceneOf(G.p), gain: 1.5, rate: 0.45, ref: 18 }); } G.swing = false; } }
      if (G.shook > 0) { G.shook -= dt; G.o.position.x = G.p.x + Math.sin(G.shook * 60) * 0.06 * G.shook; G.o.position.z = G.p.z + Math.cos(G.shook * 47) * 0.06 * G.shook; }
    } else if (G.state === 'broken' && G.fall < 1) { G.fall = Math.min(1, G.fall + dt * 1.6); const k = G.fall * G.fall; G.o.rotation.set(0, Math.atan2(G.n.x, G.n.z), 0); G.o.rotateX(-k * (Math.PI / 2 - 0.03)); G.o.position.set(G.p.x, G.y + 0.12, G.p.z); }
    if (G.state !== 'broken') { this.pose(G); if (G.foot < 1.9) this.block(G, hero); } else if (len2(hero, G.p) > 160) this.dropGate();
  }
  // nobody walks or drives through it while it is down
  block(G, hero) {
    const r = V(hero.x - G.p.x, 0, hero.z - G.p.z), a = r.x * G.n.x + r.z * G.n.z, s = Math.abs(r.x * G.n.z - r.z * G.n.x), m = this.g.c.heroControls && this.g.c.heroControls.mount, car = m && m.driving && m.chariot, room = car ? 3.4 : 0.9; if (s > 8 || Math.abs(a) > room) return;
    const side = G.side || (a >= 0 ? 1 : -1), put = side * room - a, S = this.g.state.pos; S.x += G.n.x * put; S.z += G.n.z * put; if (car) { m.chariot.pos.x += G.n.x * put; m.chariot.pos.z += G.n.z * put; m.chariot.speed = 0; }
  }

  // the banner of the man he fights: it stands behind his shoulder and falls with him
  // (from the first look at him: as soon as his body is there)
  wantBanner() { const s = this.ctx && this.ctx.stage, d = s && (s.objectives || []).find((o) => o.params && o.params.banner); this.bearer = d ? d.params.banner : null; this.banner(); }
  banner() { const c = this.bearer, n = c && this.sys.entities(c.who)[0]; if (!n || !n.obj) return;
    // (plain: only his health, no banner of Drupada's house on his back; hp_hard: his health on Hard.  It waits till he is a fighter: set before that, tactics.js init gave him a whole champion's again)
    if (c.plain) { if (n.tac && n.plainHp !== c.who) { n.plainHp = c.who; const T = this.g.c.heroControls && this.g.c.heroControls.tactics, hp = (T && T.diff === 'hard' && c.hp_hard) || c.hp; n.maxHp = Math.round((n.maxHp * hp) / n.tac.K.hp); n.hp = n.maxHp; } return; }
    if (n.obj.getObjectByName('house_banner')) return; n.obj.add(houseBanner());
    if (c.hp) { if (n.tac) { n.maxHp = Math.round((n.maxHp * c.hp) / n.tac.K.hp); n.hp = n.maxHp; } else n.hp = c.hp; }          // (the one duel of the act: he stands more than another champion; the difficulty counts on top, tactics.js init)
  }

  // ---------------------------------------------------------------- a bow for one fight (a driver has none of his own)
  arms() { const h = this.g.c && this.g.c.heroControls; return h && h.weapons; }
  tickLend() {
    const B = this.B, w = this.arms(); if (!w || (B.on && w.back === 'bow')) return; if (!B.on && w.back === 'bow') { this.B = null; return; }
    if (!B.on) { B.on = true; B.back = w.back; B.arrows = w.arrows; w.arrows = Math.max(w.arrows || 0, B.n); } w.back = 'bow'; if (w.choose && !(this.g.c.heroControls.mount || {}).driving) w.choose('bow'); else { w.shieldOn = false; w.selected = 'bow'; if (w.refresh) w.refresh(); }          // (in his hand at once: he has just been given it)
  }
  unlend() { const B = this.B, w = this.arms(); this.B = null; if (!B || !B.on || !w) return; if (w.back === 'bow') { w.back = B.back; if (w.selected === 'bow') { w.drawn = false; w.selected = w.main; } } w.arrows = B.arrows; if (w.refresh) w.refresh(); }

  // ---------------------------------------------------------------- all our men turn
  turn(d, c) {
    this.dropTurn(); const g = this.g, hero = g.heroF0(), to = g.locF0(c.to); if (!to) return; const n = RQ.lite ? 2 : RQ.phone ? Math.min(4, c.n || 6) : c.n || 6, w = V(to.x - hero.x, 0, to.z - hero.z).normalize(), side = V(w.z, 0, -w.x), men = [];
    for (let i = 0; i < n; i++) {
      const id = g.spawnNpc({ npcId: c.npc || null, model: c.model || 'soldier', localId: `turned_${i + 1}`, entityId: `${d.id}_turned_${i + 1}_${Math.round(g.simT || 0)}` }), x = g.npcs.get(id); if (!x) continue; const lane = (i % 2 ? 1 : -1) * (2.6 + (i % 3) * 0.9);
      this.sys.moveThing(x, g.onGround(g.free(hero.clone().addScaledVector(w, i % 2 ? 14 + i * 7 : -5 - i * 2).addScaledVector(side, lane), 3, 0.5))); x.extraFor = d.id; x.runs = true; x.ai = (y, h, dt) => this.runs(y, to, side, lane, dt); men.push(x);
    }
    const cars = [].concat(c.cars || []).map((i) => this.sys.entities(i)[0]).filter((x) => x && !this.sys.isProp(x)); cars.forEach((x, i) => { this.sys.moveThing(x, g.onGround(g.free(hero.clone().addScaledVector(w, 9 + i * 8).addScaledVector(side, 3.4), 3, 1.2))); this.sys.paceCar(x, true); x.ai = (y, h, dt) => this.runs(y, to, side, 3.4, dt, 8.5); });
    this.T = { id: d.id, men, cars, t: 0 };
  }
  runs(x, to, side, lane, dt, v = 4.6) { const p = to.clone().addScaledVector(side, lane); if (len2(x.pos, p) < 3) { x.speed = 0; x.there = true; return true; } this.sys.step(x, this.g.onGround(p), dt, v, 0); return true; }
  dropTurn() { if (!this.T) return; for (const x of this.T.men) if (!x.gone) this.g.despawnNpc(x.id); for (const x of this.T.cars) { x.ai = null; if (!x.gone) this.sys.paceCar(x, false); } this.T = null; }
  tickTurn(dt) { const T = this.T; T.t += dt; const hero = this.g.heroF0(); for (const x of [...T.men]) if (x.gone || ((x.there || T.t > 45) && (len2(x.pos, hero) > 40 || !this.sys.ways.seen(x.pos)))) { if (!x.gone) this.g.despawnNpc(x.id); T.men.splice(T.men.indexOf(x), 1); } if (!T.men.length && T.t > 45) this.dropTurn(); }

  // ---------------------------------------------------------------- the men of the line
  line(d, c) {
    const had = this.L; if (had && had.at === c.at && had.men.some((m) => !m.x.gone)) { had.id = d.id; return; } this.dropLine(); const g = this.g, at = g.locF0(c.at); if (!at) return;
    const alive = (c.carts || []).filter((f) => !isSet(this.ctx.getFlag(f))).length, M = menFor(c.each || 4, RQ.phone, RQ.lite), n = (c.always || 0) + alive * M.n, men = [];
    for (let i = 0; i < n; i++) {
      const id = g.spawnNpc({ npcId: c.npc || null, model: c.model || 'levy_spearman', localId: `line_${i + 1}`, entityId: `${d.id}_line_${i + 1}_${Math.round(g.simT || 0)}` }), x = g.npcs.get(id); if (!x) continue; const a = (i / n) * Math.PI * 2 + 0.4, r = 5.2 + (i % 2) * 1.7, home = g.onGround(g.free(at.clone().add(V(Math.sin(a) * r, 0, Math.cos(a) * r)), 3, 0.7));
      this.sys.moveThing(x, home); x.extraFor = 'line'; x.ally = true; const m = { x, home, wait: 2 + (i * 1.7) % 4, a }; x.ai = (y, h, dt) => this.stands(m, h, dt); men.push(m);
    }
    for (const [i, x] of (c.with || []).map((k) => this.sys.entities(k)[0]).filter((k) => k && !k.gone).entries()) { const a = 2.2 + i * 1.9, m = { x, own: true, home: g.onGround(g.free(at.clone().add(V(Math.sin(a) * 3.4, 0, Math.cos(a) * 3.4)), 3, 0.7)), wait: 3 + i * 2, a }; x.ai = (y, h, dt) => this.stands(m, h, dt); men.push(m); }
    this.L = { id: d.id, at: c.at, men, every: M.every, carts: alive }; this.log.push(`line: ${n} men, ${alive} carts`);
  }
  dropLine() { if (!this.L) return; for (const m of this.L.men) { if (m.own) { m.x.ai = null; m.x.faceTarget = null; } else if (!m.x.gone) this.g.despawnNpc(m.x.id); } this.L = null; }
  // he keeps his place, steps to a foe who comes near it, and strikes now and then
  stands(m, hero, dt) {
    const x = m.x, L = this.L; if (!L) return false; m.wait -= dt; m.look = (m.look || 0) - dt; if (m.look <= 0) { m.look = 0.4; let f = null, bd = 6.5; for (const n of this.sys.foes()) { if (n.gone || n.down || n.unaware) continue; const k = len2(n.pos, m.home); if (k < bd) { bd = k; f = n; } } m.foe = f; }
    const f = m.foe && !m.foe.down && !m.foe.gone ? m.foe : null; if (!f) { x.faceTarget = null; if (len2(x.pos, m.home) > 0.8) { this.sys.step(x, m.home, dt, 1.8, 0.4); return true; } x.speed = 0; x.faceTarget = V(m.home.x + Math.sin(m.a) * 6, m.home.y, m.home.z + Math.cos(m.a) * 6); return true; }
    const d = len2(x.pos, f.pos); x.faceTarget = f.pos.clone(); if (d > 2.1) { this.sys.step(x, f.pos, dt, 2.6, 1.9); return true; } x.speed = 0;
    if (m.wait <= 0) { m.wait = m.own ? 6 : L.every; if (this.g.acting) this.g.acting.perform(x.id, 'fight', { seconds: 0.9 }); this.sound('hit_wood', { pos: this.g.sceneOf(f.pos), gain: 0.7, ref: 6 }); L.hits = (L.hits || 0) + 1; this.sys.damage(f, f.tac && f.tac.kind === 'champion' ? 0 : 34, false); }
    return true;
  }

  // ---------------------------------------------------------------- every step
  update(dt) {
    if (this.bearer) this.banner();
    if (!(dt > 0) || (!this.C && !this.G && !this.D && !this.T && !this.L && !this.Y && !this.B)) return; const g = this.g, r = g.runner; if (!this.ctx || !r) { this.clear(); return; } if (this.G && this.G.pre != null && !this.sys.dark) this.tickPre(dt); if (g.cine || this.sys.dark || r.state !== 'stage' || (this.G && this.G.pre != null)) { if (this.G && this.G.state === 'broken') this.tickGate(dt); return; }
    if (this.Y) { this.Y.t += dt; this.Y.o.material.opacity = 0.86 + 0.14 * Math.sin(this.Y.t * 5.3) * Math.sin(this.Y.t * 2.1); if (this.ctx.stage !== this.Y.stage) this.dropFires(); }
    if (this.B) this.tickLend(); if (this.C) this.tickCarts(dt); if (this.G) this.tickGate(dt); if (this.T) this.tickTurn(dt);
    if (this.D) { const D = this.D; D.t += dt; D.next -= dt; if (D.next <= 0) { D.next = beatS(D.c, D.t, D.T); this.sound('dundubhi', { gain: 1.2, rate: 0.72 }); D.n = (D.n || 0) + 1; } }
    if (this.L && this.L.id && !this.goal(this.L.id)) this.L.id = null;
  }
  testApi() { return { carts: this.C && this.C.list.map((x) => ({ flag: x.flag, lost: x.lost, fire: !!x.fire, left: Math.round(x.left) })), torches: this.C ? this.C.men.size : 0, gate: this.G && { state: this.G.state, foot: +this.G.foot.toFixed(2), t: +this.G.t.toFixed(1) }, line: this.L && { men: this.L.men.length, carts: this.L.carts, hits: this.L.hits || 0 }, turned: this.T ? this.T.men.length : 0, beats: this.D ? this.D.n || 0 : 0, log: this.log.slice(-40) }; }
}

// ---------------------------------------------------------------- the shapes (one draw call each)
let _gate = null, _burnt = null, _banner = null, _spot = null;
function spot() { if (!_spot) { const n = 32, a = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const x = (i % n) / (n - 1) * 2 - 1, y = Math.floor(i / n) / (n - 1) * 2 - 1, k = Math.max(0, 1 - Math.hypot(x, y)); a.set([255, 255, 255, Math.round(255 * k * k)], i * 4); } _spot = new THREE.DataTexture(a, n, n); _spot.needsUpdate = true; } return _spot; }
function joined(P) {          // boxes of one colour each in one geometry
  const pos = [], nor = [], col = [], c = new THREE.Color(); for (const [g, hex] of P) { const q = g.index ? g.toNonIndexed() : g; pos.push(...q.attributes.position.array); nor.push(...q.attributes.normal.array); c.setHex(hex); for (let i = 0; i < q.attributes.position.count; i++) col.push(c.r, c.g, c.b); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return G;
}
const box = (w, h, d, x, y, z, hex, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); g.translate(x, y, z); return [g, hex]; };
function gateMesh() {
  if (!_gate) { const P = [], W = 13.4, H = 10; for (let i = 0; i <= 12; i++) { const x = -W / 2 + (W * i) / 12; P.push(box(0.34, H, 0.34, x, H / 2 + 0.25, 0, i % 3 ? 0x5b3d24 : 0x4a3019)); const s = new THREE.ConeGeometry(0.2, 0.55, 5); s.rotateX(Math.PI); s.translate(x, 0.27, 0); P.push([s, 0x3b3a3c]); } for (const y of [1.0, 2.7, 4.4, 6.1, 7.8, 9.5]) { P.push(box(W + 0.4, 0.36, 0.3, 0, y, 0.2, 0x69482b)); for (let i = 0; i <= 12; i += 2) P.push(box(0.16, 0.16, 0.1, -W / 2 + (W * i) / 12, y, 0.4, 0x8b7a52)); } _gate = { g: joined(P), m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, name: 'town_gate' }) }; }
  const o = new THREE.Mesh(_gate.g, _gate.m); o.name = 'town_gate'; o.castShadow = !RQ.phone; o.receiveShadow = true; return o;
}
// the wheel of the water gate: two posts, and between them a drum with a rope and four long spokes
let _wheel = null;
function windlass() {
  if (!_wheel) {
    const A = [box(0.22, 1.7, 0.26, -0.85, 0.85, 0, 0x4a3019), box(0.22, 1.7, 0.26, 0.85, 0.85, 0, 0x4a3019), box(2.1, 0.16, 0.7, 0, 0.08, 0, 0x5b3d24)], B = [], cyl = (r, h, x, hex) => { const c = new THREE.CylinderGeometry(r, r, h, 10); c.rotateZ(Math.PI / 2); c.translate(x, 0, 0); B.push([c, hex]); };
    cyl(0.17, 1.5, 0, 0x69482b); cyl(0.23, 0.7, 0.1, 0xb59a63); for (const x of [-0.62, 1.1]) for (let i = 0; i < 2; i++) { const s = new THREE.BoxGeometry(0.09, 1.9, 0.09); s.rotateX((i * Math.PI) / 2 + 0.4); s.translate(x, 0, 0); B.push([s, 0x7a5533]); }
    _wheel = { a: joined(A), b: joined(B), m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, name: 'gate_wheel' }) };
  }
  const post = new THREE.Mesh(_wheel.a, _wheel.m), turns = new THREE.Mesh(_wheel.b, _wheel.m); post.name = 'gate_wheel'; turns.position.y = 1.25; post.add(turns); return [post, turns];
}
function houseBanner() {
  if (!_banner) { const P = [box(0.05, 3.3, 0.05, 0, 1.95, -0.26, 0x5b3d24), box(0.9, 0.05, 0.05, 0.42, 3.5, -0.26, 0x5b3d24), box(0.8, 1.15, 0.025, 0.46, 2.9, -0.26, 0xe6ddc0), box(0.8, 0.16, 0.03, 0.46, 2.4, -0.26, 0x2e4a86), box(0.3, 0.3, 0.035, 0.46, 2.98, -0.26, 0xc9992e, Math.PI / 4)]; _banner = { g: joined(P), m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, name: 'house_banner' }) }; }
  const o = new THREE.Mesh(_banner.g, _banner.m); o.name = 'house_banner'; o.castShadow = !RQ.phone; return o;
}
let _ashes = null;
function ashes() {          // a rick burnt to the ground: a black ring and a low heap
  if (!_ashes) { const P = [], K = 0x17120f; const r = new THREE.CircleGeometry(1.9, 18); r.rotateX(-Math.PI / 2); r.translate(0, 0.05, 0); P.push([r, K]); for (let i = 0; i < 7; i++) { const a = i * 0.9, c = new THREE.ConeGeometry(0.62 - (i % 3) * 0.12, 0.34 + (i % 2) * 0.16, 7); c.translate(Math.sin(a) * (0.35 + (i % 3) * 0.3), 0.18, Math.cos(a) * (0.35 + (i % 3) * 0.3)); P.push([c, i % 2 ? K : 0x2b211a]); } _ashes = { g: joined(P), m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }) }; }
  const o = new THREE.Mesh(_ashes.g, _ashes.m); o.name = 'burnt_rick'; o.receiveShadow = true; return o;
}
function burnt() {
  if (!_burnt) { const P = [], K = 0x1c1612; for (const x of [-0.62, 0.62]) P.push(box(0.13, 0.13, 2.7, x, 0.42, 0, K, 0)); for (let i = 0; i < 5; i++) P.push(box(1.5 - (i % 2) * 0.5, 0.06, 0.16, (i % 2) * 0.2, 0.52 - i * 0.03, -1.1 + i * 0.55, i % 2 ? 0x2a1d14 : K, (i - 2) * 0.09)); for (const x of [-0.86, 0.86]) { const w = new THREE.TorusGeometry(0.5, 0.06, 5, 12, x < 0 ? 4.4 : 6.28); w.rotateY(Math.PI / 2); if (x < 0) w.rotateZ(1.1); w.translate(x, x < 0 ? 0.16 : 0.5, 0.1); P.push([w, K]); } const a = new THREE.CylinderGeometry(1.05, 1.25, 0.03, 20); a.translate(0, 0.015, 0); P.push([a, 0x4d463c]); _burnt = { g: joined(P), m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, name: 'burnt_cart' }) }; }
  const o = new THREE.Mesh(_burnt.g, _burnt.m); o.name = 'burnt_cart'; o.receiveShadow = true; return o;
}
