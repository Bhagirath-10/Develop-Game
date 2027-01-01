// Three heroes to play (docs/design/03 Part 2, 08 C2, 11 C10): the Sainik, Bhanu and Vasanti.
//   a mission is played as the hero its file names (player.start_as; "hero" or nothing: whoever is played now), also after
//   Retry, Restart, a load inside it and where the mission itself changes the hero (wait params.switch_to);
//   in free roam the hero wheel changes him or her: hold Alt or F5 / F6 / F7, the touch button, LB + d-pad down;
//   each one has an own purse, bag, weapons, horse, health, Dharma, respect, skills and place (heroes_rules.js OWN);
//   the change: the camera goes up over the roofs (or high over the land), the body, the things and the place are
//   changed while he is a dot below, and it comes down on the other one.  Only one hero's body is worn at a time.
// The mission runner, the world systems and the hero's controls stay as they are: their methods are stepped in front of
// here (as hero.js bridge() and economy.js do), so this file is the one place where the hero changes.
import { indoor } from './indoor.js';
import * as THREE from 'three';
import { releaseBody } from '../people.js';
import { heroKit } from '../ui/saves_safe.js';
import { access } from '../ui/access.js';
import { audio } from '../audio/audio.js';
import { darkUntil } from './dark.js';
import { camClear, openSky } from './camclear.js';
import { HeroWheel } from '../ui/hero_wheel.js';
import { HORSE_STAMINA } from './player/mount.js';
import { TAKEDOWN } from './player/acts.js';
import { HEAT } from './player/heat.js';
import { HEROES, FIRST, HERO, KIT, PLAY, FOCUS, OWN, SWITCH, STAYS_MIN, heroOf, missionHero, isUnlocked, blipLook, waiting, whyNot, skyPlan, overHim, clockJump, homesOf, homeFrom, startRecord, toEntry, readHeroes } from './heroes_rules.js';
import { heroName, heroWord, PLACE_WORD } from './heroes_words.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const flat = (v) => V(v.x, 0, v.z);
const ease = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
const clone = (o) => JSON.parse(JSON.stringify(o));
const HEIGHT0 = 1.76;                  // the Sainik's: the measure of the camera and of what hangs on the body
const KEYS = { F5: 'p_sainik', F6: 'p_bhanu', F7: 'p_vasanti' };

export function attachHeroes(game, ctl, c) { const h = new Heroes(game, ctl, c); game.heroes = h; return h; }

export class Heroes {
  // c: { world, state, camera }
  constructor(g, h, c) {
    Object.assign(this, { g, h, c });
    this.active = FIRST; this.bodyId = this.body0 = g.c.hero.c.id;       // body0: another one in his place (?hero=, the tests)
    this.recs = {};
    this.bodyP = null; this.tok = 0; this.flight = null; this.figures = new Map(); this.leftIn = {}; this.switches = 0;
    this.focus = null; this.focusMeter = 100; this.log = []; this.times = []; this.lastAuto = 0; this.metT = 0;
    this.wheel = new HeroWheel({ items: () => this.wheelItems(), word: (k) => this.w(k), lang: () => this.lang(), choose: (id) => this.go(id), device: () => h.input.device });
    this.wrap(); this.listen(); this.applyPlay();
  }
  lang() { return this.g.hud.lang || 'en'; }
  w(k) { return heroWord(this.lang(), k); }
  name(id = this.active) { return heroName(id, this.lang()); }
  get ui() { return this.h.c.ui || null; }
  playS() { return (this.ui && this.ui.playTime) || 0; }
  get chapter() { return this.g.progress.chapter || 1; }
  unlocked(id) { return isUnlocked(id, this.chapter); }
  note(m) { this.log.push(m); if (this.log.length > 60) this.log.shift(); this.g.hub.log('hero: ' + m); }

  // ======================================================================= what is his own: taken off and put on
  placeRec() { if (indoor.on) return { region: null, ...indoor.on.outside }; const g = this.g, s = this.c.state, k = g.f0ToKm(g.heroF0()); return { region: null, x_km: +k.x.toFixed(5), y_km: +k.y.toFixed(5), z_m: +s.pos.y.toFixed(2), heading_deg: +(((((Math.PI - s.yaw) * 180) / Math.PI) % 360 + 360) % 360).toFixed(1) }; }
  // the hero played now as a record (his numbers live in game.js, the runner's progress and the controls)
  take() {
    const g = this.g, h = this.h, r = { place: this.placeRec(), left: Math.round(this.playS()), items: Object.fromEntries([...g.items].filter(([, n]) => n > 0)), money: g.money };
    for (const k of OWN) r[k] = clone(g.progress[k] ?? null);
    Object.assign(r, { hp: g.sys.heroHp > 0 ? g.sys.heroHp : 30, bala: h.moves.bala, dhyana: h.bow.dhyana, water: h.satchel.waterUses, arms: g.flags.get('econ.kit') || null, kit: heroKit(g) });
    return r;
  }
  rec(id) { return this.recs[id] || (this.recs[id] = startRecord(id)); }
  put(id, r) {
    const g = this.g, h = this.h, w = h.weapons, k0 = KIT[id];
    g.items.clear(); for (const [k, n] of Object.entries(r.items || {})) g.items.set(k, n);
    g.money = r.money || 0;
    for (const k of OWN) g.progress[k] = clone(r[k] ?? { standing: {}, skill: {}, level: 1, grade: 'padati' }[k] ?? 0);
    g.sys.heroHp = r.hp ?? 100; h.moves.bala = r.bala ?? 100; h.bow.dhyana = r.dhyana ?? 100; h.satchel.waterUses = r.water ?? 5;
    // the weapons: the meshes are put on with the body (w.hand null: nothing is hung on the one that goes)
    this.dressOff(); const kit = r.kit || {};
    Object.assign(w, { own: k0.own.slice(), back: kit.back !== undefined ? kit.back : k0.back, horseCarries: Array.isArray(kit.horseCarries) ? kit.horseCarries.slice() : [], drawn: false, shieldOn: false });
    if (k0.back === null && w.back === 'bow') w.back = null;
    this.putArms(r.arms || JSON.stringify(k0.arms));
    w.selected = kit.selected && w.carried(kit.selected) ? kit.selected : w.main;
    if (Array.isArray(kit.quick) && kit.quick.length === h.satchel.quick.length) h.satchel.quick = kit.quick.slice();
    if (g.campaign) { g.campaign.shownDharma = g.progress.dharma; g.campaign.shownStanding = { ...g.progress.standing }; g.campaign.lastReason = null; }
    g.onItems();
  }
  putArms(str) {
    const g = this.g, e = g.economy; g.flags.set('econ.kit', str);
    if (e) { e.kitStr = null; e.syncKit(); this.h.weapons.arrows = e.kit.arrows; }
  }
  dressOff() { this.h.weapons.hand = null; }
  // off the horse or the car, nothing in the hand, no menu, no wanted level: the one who goes leaves cleanly
  letGo() {
    const g = this.g, h = this.h, m = h.mount;
    if (m.riding) m.dismount(true); if (m.driving) m.leaveChariot();
    if (m.horse) { h.scene.remove(m.horse.H.o); m.horse = null; }
    if (m.chariot) { h.scene.remove(m.chariot.C.g); m.chariot = null; }
    if (h.carry.held) h.carry.drop(); if (h.bear && h.bear.on) h.bear.lay();
    if (h.bow.aiming) h.bow.setAim(false); h.bow.focus = false; h.melee.unlock(); h.melee.setBlock(false); h.melee.attack = null; h.melee.dodge = null; h.melee.flinch = 0;
    if (h.acts.busy) h.acts.stop(); h.acts.wheel.show(false); if (h.social.menu) h.social.close(); if (h.wheelOpen) h.closeWheel(null); if (h.satchelOpen) h.toggleSatchel(false);
    h.moves.crouch = false; this.setFocus(false); this.wheel.show(false);
    if (g.heat && g.heat.level > 0) g.heat.reset();
    h.clips = {};
  }
  // from the one played now to `id`: the numbers at once, the body when it is read (ready())
  become(id, rec = null, why = '') {
    if (!HERO[id]) return false;
    const from = this.active; if (from === id && !rec) return false;
    this.letGo();
    if (from !== id) this.recs[from] = this.take();
    this.active = id; this.g.hub.world.heroId = id; this.switches++;
    this.put(id, rec || this.rec(id)); delete this.recs[id];
    this.applyPlay(); this.doubles();
    this.note(`${from} -> ${id} ${why}`);
    this.g.bus.emit('HeroChanged', { from, heroId: id, why });
    return true;
  }

  // ======================================================================= the body
  charOf(id) { return this.g.manifest.characters.find((x) => x.id === id) || null; }
  // the body read in ahead: the mission offered is another hero's, or the wheel is open
  prepare(id) { const ch = this.charOf(id); if (!ch || id === this.bodyId || this.prepared === id) return; this.prepared = id; Promise.resolve(this.g.c.prepareCharacter(this.g.c.base + ch.glb, ch.colours)).catch(() => { this.prepared = null; }); }
  // the active hero's body, worn; gate: a promise to wait for before it is put on (the camera is up)
  wearBody(gate = null) {
    const id = this.active === FIRST ? this.body0 : this.active, tok = ++this.tok; const t0 = performance.now();
    const p = (async () => {
      const ch = this.charOf(id); let rig = null;
      if (id !== this.bodyId && ch) try { rig = await this.g.c.loadCharacter(this.g.c.base + ch.glb, ch.colours); } catch (e) { this.note(`body ${id}: ${e.message}`); }
      this.readMs = Math.round(performance.now() - t0);
      if (gate) await gate;
      if (tok !== this.tok) { if (rig) releaseBody(rig); return this.bodyP; }        // changed again meanwhile: the later one dresses
      const hero = this.g.c.hero, h = this.h, w = h.weapons;
      if (rig) {
        const old = hero.rig;
        w.letGo(); if (this.g.nocked) { hero.obj.remove(this.g.nocked); this.g.nocked = null; }
        rig.root.position.y = -rig.footY; rig.isHero = true; hero.obj.add(rig.root); hero.obj.remove(old.root); old.isHero = false; releaseBody(old);
        hero.rig = rig; hero.c = ch; this.bodyId = id; h.clipNow = null;
      }
      w.size = this.bodyId === this.body0 ? 1 : (hero.rig.height || HEIGHT0) / HEIGHT0;
      this.g.hud.heroColour = HERO[this.active].hex;
      w.init(); this.prepared = null;
      return true;
    })();
    this.bodyP = p;
    // (no camera goes up over the change, a retry or a check that plays by itself: the wrong hero is not seen, and the scene that begins waits for the right one)
    if (!gate && !this.flight && id !== this.bodyId && this.charOf(id)) darkUntil(this.g, p);
    return p;
  }
  ready() { return this.bodyP || Promise.resolve(true); }

  // ======================================================================= a change, seen from above
  canFly() {
    const g = this.g, u = this.ui;
    return !this.noFlight && !!u && u.mode === 'play' && !(g.autopilot && g.autopilot.on) && !g.coldOpen && !g.endingRunning;
  }
  // o: { A, B: { x, y } km, plan, atTop: async fn, lines, id }
  fly(o) {
    const g = this.g, cam = this.c.camera, W = this.c.world; this.endFlight();
    const look = V(); cam.getWorldDirection(look); look.multiplyScalar(8).add(cam.position);
    const at = (v) => { const k = W.toWorldKm(v); return { x: k.x, y: k.y, h: v.y }; };
    let up; const top = new Promise((r) => { up = r; });
    // under a roof or a house's thatch the camera does not go through the boards: the change where he stands is a dark moment, a long one is dark while it leaves or enters the room
    const roof = this.roofed(o.A), here = o.plan.km < 0.03;
    const f = this.flight = { ...o, roof, phase: 'up', t: 0, from: at(cam.position), look: at(look), yaw: this.c.state.camYaw, hero0: this.c.state.pos.y, up, top, ready: false, fade: access.calm || (roof && here), t0: performance.now(), last: performance.now(), marks: {} };
    document.body.classList.add('hs-fly');
    this.wheel.card(this.card(o.id), o.lines || []);
    if (f.fade || roof) this.wheel.dark.classList.add('on');
    g.camOverride = () => this.flyCam();
    this.h.input.clearAll(); this.c.state.speed = 0;
    try { audio.ui('move'); } catch { /* no sound yet */ }
    top.then(async () => { try { if (o.atTop) await o.atTop(); } catch (e) { this.note('change: ' + (e && e.message)); } await this.ready(); f.marks.ready = performance.now() - f.t0; f.ready = true; });
    return new Promise((r) => { f.done = r; });
  }
  card(id) { return { id, name: this.name(id), hex: HERO[id].hex, shape: HERO[id].shape }; }
  km(p, h) { const v = this.c.world.toLocal(p.x, p.y); v.y = h; return v; }
  // something is over him where he stands now, at p
  roofed(p) { return !!(this.g.places && this.g.places.under(p)) || !openSky(this.g); }
  // from above, turned the way the camera looked
  above(p, ground, H, yaw) { const l = this.km(p, ground + 1.2); return { pos: l.clone().add(V(-Math.sin(yaw) * H * 0.3, H, -Math.cos(yaw) * H * 0.3)), look: l }; }
  // where the camera will be when it is down: the scene's own shot, or behind the hero as main.js puts it, and like there not in
  // the wall behind him (one saw a house from inside, and then the picture jumped)
  below() {
    const g = this.g, s = this.c.state; const sh = g.cine && g.shot(); if (sh) return { pos: sh.pos.clone(), look: sh.look.clone(), scene: true };
    const yaw = s.camYaw, pt = s.camPitch, dist = s.camDist || 4.2, right = V(-Math.cos(yaw), 0, Math.sin(yaw));
    const head = V(s.pos.x, s.pos.y + 1.55 + (s.camLift || 0), s.pos.z), pivot = head.clone().addScaledVector(right, 0.5 * Math.max(0.45, Math.min(1.2, dist / 4.2)));
    const back = V(-Math.sin(yaw) * Math.cos(pt), -Math.sin(pt), -Math.cos(yaw) * Math.cos(pt));
    return { pos: camClear(g, camClear(g, head, pivot.clone(), 0), pivot.clone().addScaledVector(back, dist * (s.camFar || 1))), look: pivot.clone().add(V(0, 0.12, 0)).addScaledVector(back, -2.5) };
  }
  flyCam() {
    const f = this.flight; if (!f) return null;
    const now = performance.now(), dt = Math.min(0.12, (now - f.last) / 1000); f.last = now; f.t += dt;
    const P = f.plan, A = f.A, B = f.B || f.A, s = this.c.state; let out;
    if (f.phase === 'up') {
      const k = ease(f.t / P.up), a = this.above(A, f.hero0, P.height, f.yaw);
      out = { pos: overHim(this.km(f.from, f.from.h), a.pos, this.km(A, f.hero0), k, V()), look: this.km(f.look, f.look.h).lerp(a.look, Math.min(1, k * 1.6)) };
      if (f.t >= P.up) { f.phase = 'over'; f.t = 0; f.marks.top = now - f.t0; if (!f.fade) this.wheel.dark.classList.remove('on'); f.up(); }
    } else if (f.phase === 'over') {
      const k = P.pan ? ease(f.t / P.pan) : 1; const at = { x: A.x + (B.x - A.x) * k, y: A.y + (B.y - A.y) * k };
      out = this.above(at, f.hero0, P.height, f.yaw);
      if (f.t >= P.pan + (f.first ? 1.8 : 0.25) && (f.ready || f.t > 45)) {
        f.marks.down = now - f.t0; if (f.fade) { this.endFlight(); return null; }          // (a dark moment has no way down: the story stands still during a flight, and one saw his back for that long before the scene began)
        f.phase = 'down'; f.t = 0; f.yaw1 = s.camYaw; f.roof1 = this.roofed(B);
      }
    } else {
      const k = f.t / P.down; if (f.roof1 && k > 0.4) this.wheel.dark.classList.add('on'); const a = this.above(B, s.pos.y, P.height, f.yaw), b = this.below();
      out = { pos: b.scene ? a.pos.lerp(b.pos, ease(k)) : overHim(b.pos, a.pos, s.pos, 1 - ease(k), V()), look: a.look.lerp(b.look, ease(Math.max(0, k * 1.5 - 0.5))) };
      if (k >= 1) { this.endFlight(); return f.fade ? null : out; }
    }
    return f.fade ? null : out;           // less motion: a dark moment, the camera stays with him
  }
  endFlight() {
    const f = this.flight; if (!f) return;
    this.flight = null; this.g.camOverride = null; document.body.classList.remove('hs-fly'); this.wheel.dark.classList.remove('on');
    // the card goes; at once where somebody speaks or a card of the story is up (it stands in the same place)
    clearTimeout(this.wheel.cardT); this.wheel.cardT = setTimeout(() => this.wheel.cardOff(), this.g.hud.render.sub || this.g.cine || (this.g.hud.cardLeft || 0) > 0 ? 0 : f.first ? 3500 : 1400);
    f.up(); const all = performance.now() - f.t0;
    this.times.push({ id: f.id, ms: Math.round(all), top: Math.round(f.marks.top || 0), ready: Math.round(f.marks.ready || 0), down: Math.round(f.marks.down || 0), read: this.readMs, km: Math.round(f.plan.km * 1000) / 1000 }); if (this.times.length > 60) this.times.shift();
    if (f.done) f.done();
  }
  // the first time each one is played: who this is
  lines(id, other) {
    const k = 'hero.met.' + id, first = !this.g.flags.get(k);
    if (first) this.g.flags.set(k, true);
    return { first, lines: first ? [this.w('who_' + id), this.w('how_' + id)] : [other || ''] };
  }

  // ======================================================================= the mission's hero
  // a mission starts (runner.start, before its loadout is given and its first checkpoint taken)
  onStarted(def) {
    this.leftIn = {}; this.clearFigures();
    const id = missionHero(def, this.active);
    if (id !== this.active) this.change(id, { why: 'mission ' + def.id });
    this.wrapCtx(this.g.runner.ctx); this.missionDef = def;
  }
  // the hero changes where he stands, or at `place` (F0) of the mission: the numbers now, the rest while the camera is up
  change(id, o = {}) {
    if (this.active !== id || o.rec) this.become(id, o.rec, o.why);
    const L = this.lines(id, o.line), set = () => { if (o.place) this.g.placeHero(this.g.onGround(o.place.pos), o.place.yaw ?? this.c.state.yaw); };
    // a place far off: he is put there, the ground is made, and he is set on it
    const put = async () => { set(); if (!o.place) return; const k = this.g.f0ToKm(o.place.pos), n = this.switches; await this.ground(k.x, k.y); if (n === this.switches && this.active === id) set(); };
    if (!this.canFly()) { const on = put(); if (L.first) this.g.hud.toast(L.lines[0], 5); const body = this.wearBody(); return on.then(() => body); }
    const g = this.g, A = g.f0ToKm(g.heroF0()), B = o.place ? g.f0ToKm(o.place.pos) : A;
    const p = this.fly({ id, A, B, plan: skyPlan(Math.hypot(A.x - B.x, A.y - B.y)), lines: L.lines, first: L.first, atTop: put });
    this.wearBody(this.flight.top);
    return p;
  }
  // the runner's checkpoints know whose they are: Retry goes back to that hero with what he had there
  wrapCtx(ctx) {
    if (!ctx || ctx.heroWrapped) return; ctx.heroWrapped = true;
    const take = ctx.takeCheckpoint.bind(ctx), back = ctx.restoreCheckpoint.bind(ctx);
    ctx.takeCheckpoint = (st) => { const cp = take(st); Object.assign(cp, { hero: this.active, switches: this.switches, rec: this.take(), others: clone(this.recs) }); return cp; };
    ctx.restoreCheckpoint = (cp) => {
      if (!cp.hero) this.oldCheckpoint(cp, ctx);
      else if (cp.hero !== this.active || cp.switches !== this.switches) {
        // the hero changed since: each one's numbers as they were, so nothing of the journal is left to undo
        this.become(cp.hero, clone(cp.rec), 'checkpoint'); this.recs = clone(cp.others || {}); delete this.recs[cp.hero];
        ctx.journal.length = Math.min(ctx.journal.length, cp.journalMark); cp.switches = this.switches;
        this.wearBody();
      }
      back(cp);
    };
  }
  // a checkpoint of a save from before the three heroes: it was made with the Sainik in everybody's mission
  oldCheckpoint(cp, ctx) {
    cp.hero = this.active; cp.switches = this.switches;
    if (this.active === FIRST) { cp.rec = this.take(); cp.others = {}; return; }
    cp.nishka = this.g.money;                                                  // his purse stays his
    const r = this.recs[FIRST], load = (ctx.def.player && ctx.def.player.loadout) || [];
    if (r) for (const i of load) if (r.items[i]) delete r.items[i];             // the mission's things are with the one who plays it
    cp.rec = this.take(); cp.others = clone(this.recs);
  }
  // the mission changes the hero in the middle (wait params.switch_to; a scene with switch_to)
  missionSwitch(to, scene = null) {
    const id = heroOf(to), ctx = this.g.runner.ctx; if (!id || !ctx) return false;
    if (id === this.active) return true;
    const here = { pos: this.g.heroF0().clone(), yaw: this.c.state.yaw }; const from = this.active;
    let place = this.spotFor(id, ctx, scene);
    if (scene && place && flat(place.pos).distanceTo(flat(here.pos)) < 60) place = null;      // a scene goes on where it was shown
    if (!scene) { const s = this.startOf(id, ctx); if (s && (!place || flat(place.pos).distanceTo(flat(s.pos)) > s.near)) place = s; }
    this.leftIn[from] = here; delete this.leftIn[id];
    this.change(id, { why: 'in ' + ctx.def.id, place });
    if (place && flat(place.pos).distanceTo(flat(here.pos)) > 6) this.figure(from, here);
    return true;
  }
  // the goal after "Switch to him" starts at a place of its own (params.start_at): he is there at once.  (He was put where he had last stood, the
  // start came a moment before the ground there was made, and he was set back: from the reeds he walked a kilometre to the tunnel he should have been in)
  startOf(id, ctx) {
    const objs = (ctx.stage || {}).objectives || [], w = objs.find((o) => o.type === 'wait' && o.params && heroOf(o.params.switch_to) === id), n = w && objs.find((o) => o.params && o.params.after === w.id && o.params.start_at), p = n && this.g.locF0(n.params.start_at);
    return p ? { pos: this.g.free(p.clone().add(V(0, 0, 3.2)), 8, 0.6), yaw: Math.PI, near: Math.max(4, Number(n.params.start_near_m) || 40) } : null;
  }
  spotFor(id, ctx, scene) {
    const g = this.g;
    for (const n of g.npcs.values()) if (heroOf(n.npcId) === id && !n.retired && !n.dead && !this.isFigure(n)) return { pos: n.pos.clone(), yaw: n.yaw };
    if (this.leftIn[id]) return this.leftIn[id];
    const st = ctx.stage || {}, objs = st.objectives || [];
    if (!scene) {
      const i = objs.findIndex((o) => o.type === 'wait' && o.params && heroOf(o.params.switch_to) === id);
      for (const o of [...objs.slice(i + 1), ...this.nextObjectives(ctx, st)]) {
        const p = o.target && g.props.get(ctx.entityIdOf(o.target)); if (!p) continue;
        const pos = g.free(p.pos.clone().add(V(2.4, 0, 0.8)), 5, 0.6); return { pos, yaw: Math.atan2(p.pos.x - pos.x, p.pos.z - pos.z) };
      }
    }
    // where the stage puts its people
    const sp = (st.on_enter || []).find((a) => /^spawn/.test(a.type || '') && (a.location || a.at)); const l = sp && g.locF0(sp.location || sp.at);
    return l ? { pos: g.free(l.clone(), 6, 0.6) } : null;
  }
  nextObjectives(ctx, st) { const n = typeof st.next === 'string' ? ctx.def.stages.find((s) => s.id === st.next) : null; return n ? ctx.goalsOf(n) : []; }
  switchWanted() { const b = this.g.runner.busy && this.g.sys.boards.find((x) => x.kind === 'switch'); return b ? heroOf(b.hero) : null; }

  // ======================================================================= the wheel: free roam
  facts() {
    const g = this.g, h = this.h, m = h.mount;
    return { chapter: this.chapter, active: this.active, mission: !!g.runner.busy, locked: g.inputLocked(), flying: !!this.flight, travelling: !!(g.campaign && g.campaign.travelling), room: !!(g.sabha && g.sabha.on),
      job: !!(g.jobs && g.jobs.run), heat: !!(g.heat && g.heat.level > 0), foes: h.melee.foes().length > 0, swim: h.moves.swim, air: !!h.moves.air || !!h.moves.action, mount: m.riding || m.driving };
  }
  why(id) { return whyNot(id, this.facts()); }
  count() { return HEROES.filter((id) => this.unlocked(id)).length; }
  // where the one who is not played is now: { x, y, z, deg, word }
  placeNow(id) {
    const g = this.g, r = this.recs[id];
    if (r && r.place && r.left != null && (this.playS() - r.left) / 60 < STAYS_MIN) return { x: r.place.x_km, y: r.place.y_km, z: r.place.z_m, deg: r.place.heading_deg, word: 'at_left', left: true };
    const land = this.c.world.land, list = [];
    for (const loc of homesOf(id, this.chapter, g.hour ?? 12, g.flags.get('dharma.side'))) {
      if (loc[0] === '@') { const s = land && land.spec.settlements.find((q) => q.id === loc.slice(1)); if (s) { const p = land.explore.gateOf(s); list.push({ x: p.x, y: p.y, z: null, deg: p.deg, word: 'town', town: s }); } continue; }
      const p = g.locs.has(loc) && g.location(loc); if (p && g.sys.builtTile(p)) list.push({ x: p.x, y: p.y, z: null, deg: null, word: PLACE_WORD[loc] || 'here' });
    }
    const T = homeFrom(list, r && r.left != null && r.place ? { x: r.place.x_km, y: r.place.y_km } : null); if (T) return T;
    const k = g.f0ToKm(g.heroF0()); return { x: k.x, y: k.y, z: null, deg: null, word: 'here' };
  }
  placeWord(T) { return T.town ? this.c.world.land.explore.name(T.town) : this.w(T.word); }
  // the ground at a far place, made before the camera comes down on it: the built tiles, and the land round the hero
  // (src/land makes it round where he stands, so he is put there first and set on the finished ground after)
  async ground(x, y) {
    const u = this.ui && this.ui.c, land = this.c.world.land; if (u) await u.loadAroundKm(x, y);
    if (land && this.c.world.tileAt(x, y)) await land.ready({ x, y }, 4000);          // (the houses on a story place's open ground)
    else if (land) { await land.ready({ x, y }, 15000); land.towns.update({ x, y }); }
  }
  wheelItems() {
    const g = this.g, n = waiting(g.campaign && !g.runner.busy ? g.campaign.openChain().map((m) => ({ hero: m.hero })) : []); const F = this.facts();
    return HEROES.map((id) => {
      const y = whyNot(id, F), cur = id === this.active, k = n[id] || 0; if (!cur && !y) this.prepare(id);
      const line = cur ? this.w('you') : this.placeWord(this.placeNow(id));
      return { ...this.card(id), slot: HERO[id].slot, current: cur, why: y && !cur ? this.w(y) : null, line, waiting: this.unlocked(id) ? k : 0, label: `${this.name(id)}: ${y && !cur ? this.w(y) : line}${k ? `, ${k} ${this.w(k === 1 ? 'mission' : 'missions')}` : ''}` };
    });
  }
  openWheel(sticky) { if (this.count() < 2 || this.flight || this.wheel.open) return false; this.wheel.show(true, sticky); try { audio.ui('move'); } catch { /* */ } return true; }
  // the change in free roam; false (and a word why) when it cannot be
  go(id) {
    const y = this.why(id); if (y === 'is_you') return false;
    if (y) { this.g.hud.toast(this.w(y), 1.8); try { audio.ui('back'); } catch { /* */ } return false; }
    const g = this.g, h = this.h, u = this.ui && this.ui.c, from = this.active;
    const A = g.f0ToKm(g.heroF0()), T = this.placeNow(id), km = Math.hypot(A.x - T.x, A.y - T.y), left = this.recs[id] && this.recs[id].left;
    const L = this.lines(id, this.placeWord(T));
    const land = async () => {
      this.become(id, null, 'wheel'); this.clearFigures();
      if (u && km > 0.002) {
        u.placeKm(T.x, T.y, T.z, T.deg); await this.ground(T.x, T.y); if (this.active !== id) return;
        u.placeKm(T.x, T.y, T.z, T.deg);
        if (!T.left) { const s = this.c.state; s.pos.copy(h.freeSpot(s.pos.clone(), 14, 3)); const y1 = h.floorAt(s.pos, s.pos.y + 1); if (y1 !== null) s.pos.y = y1; }
      }
      const hrs = clockJump(left != null ? (this.playS() - left) / 60 : 0); g.setHour(((g.hour ?? 12) + hrs) % 24); this.jump = hrs;
      this.tickFigures(true); void from;                 // the one just left stands where he was when the camera comes down
    };
    let p;
    if (this.canFly()) { p = this.fly({ id, A, B: T, plan: skyPlan(km), lines: L.lines, first: L.first, atTop: async () => { await land(); await this.wearBody(); } }); }
    else p = land().then(() => { if (L.first) g.hud.toast(L.lines[0], 5); return this.wearBody(); });
    this.goP = p.then(() => { if (this.ui && this.playS() - this.lastAuto >= 300) { this.lastAuto = this.playS(); this.ui.autosave(); } return true; });
    return true;
  }

  // ======================================================================= the others in the world: never twice, never himself
  isFigure(n) { return this.figures.get(heroOf(n.npcId)) === n.id; }
  // a person of a mission who is the hero played now is not shown; where he is asked for, the player is meant
  doubles() {
    const g = this.g;
    for (const n of g.npcs.values()) {
      const id = heroOf(n.npcId); if (!id) continue;
      if (id === this.active && !n.asHero) { n.asHero = true; n.gone = true; n.obj.visible = false; }
      else if (id !== this.active && n.asHero) { n.asHero = false; n.gone = false; n.obj.visible = true; const l = this.leftIn[id]; if (l) g.placeNpc(n, g.onGround(l.pos.clone())); if (!n.rig) g.loadBody(n); }
    }
  }
  // the one who is not played, standing where he is (free roam near him; the one left behind in a mission)
  figure(id, at) {
    const g = this.g; if (id === this.active || this.figures.has(id) || !this.charOf(id)) return;
    for (const n of g.npcs.values()) if (heroOf(n.npcId) === id && !n.gone) return;          // the mission has him already
    const eid = 'hero_other_' + id; g.spawnNpc({ npcId: 'npc_' + id, model: 'hero', location: null, entityId: eid });
    const n = g.npcs.get(eid); if (!n) return;
    const p = g.onGround(at.pos.clone()); g.placeNpc(n, p); n.home = p.clone(); if (at.yaw != null) { n.yaw = at.yaw; n.obj.rotation.y = at.yaw; }
    this.figures.set(id, eid);
  }
  clearFigures() { for (const eid of this.figures.values()) this.g.despawnNpc(eid); this.figures.clear(); }
  tickFigures(now = false) {
    const g = this.g; if (g.runner.busy || (this.flight && !now) || g.coldOpen || (g.autopilot && g.autopilot.on)) return;
    const me = g.f0ToKm(g.heroF0());
    for (const id of HEROES) {
      if (id === this.active || !this.unlocked(id)) continue;
      const T = this.placeNow(id), d = Math.hypot(T.x - me.x, T.y - me.y) * 1000, on = this.figures.has(id);
      if (!on && d < 60 && d > (T.left ? 1.5 : 9) && T.word !== 'here') { const p = g.kmToF0({ x: T.x, y: T.y }); if (T.z != null) p.y = T.z; this.figure(id, { pos: T.left ? p : g.free(g.onGround(p), 8, 0.8), yaw: T.deg != null ? Math.PI - (T.deg * Math.PI) / 180 : null }); }
      else if (on && d > 90) { g.despawnNpc(this.figures.get(id)); this.figures.delete(id); }
    }
  }

  // ======================================================================= how each one plays
  get play() { return PLAY[this.active] || PLAY.p_sainik; }
  applyPlay() {
    const p = this.play; TAKEDOWN.choke = p.choke; if (!this.seeM0) this.seeM0 = HEAT.seeM; HEAT.seeM = this.seeM0 * p.seen;
    this.h.mount.turnK = 1;
  }
  // Bhanu's Sarathya focus: half speed in the saddle and on the car, up to 8 s; fills while he drives fast
  canFocus() { const m = this.h.mount; return this.play.focus && (m.riding || m.driving); }
  setFocus(on) { if (on && (!this.canFocus() || this.focusMeter < 8)) return false; if (!!this.focus !== !!on) try { audio.ui('move'); } catch { /* */ } this.focus = !!on; return true; }
  tickPlay(real) {
    const m = this.h.mount, p = this.play, x = m.riding ? m.horse : m.driving ? m.chariot : null;
    m.turnK = m.riding ? p.horseTurn : m.driving ? p.carTurn : 1;
    if (m.riding && x && !x.stam && p.horseTire !== 1) x.stam = { ...HORSE_STAMINA, gallop: HORSE_STAMINA.gallop * p.horseTire, canter: HORSE_STAMINA.canter * p.horseTire };
    if (this.focus) { this.focusMeter -= (100 / FOCUS.secs) * real; if (this.focusMeter <= 0 || !this.canFocus()) { this.focusMeter = Math.max(0, this.focusMeter); this.setFocus(false); } }
    else if (p.focus && x && x.speed * 3.6 > FOCUS.fillKmh) this.focusMeter = Math.min(100, this.focusMeter + FOCUS.fillPerS * real);
  }

  // ======================================================================= in front of the game's and the controls' methods
  wrap() {
    const g = this.g, h = this.h, me = this;
    const on = (o, k, fn) => { const f = o[k].bind(o); o[k] = (...a) => fn(f, ...a); };
    // the logic waits while the camera is away; the buttons too
    on(g, 'step', (f, dt) => { if (this.flight) return undefined; return f(dt); });
    on(g, 'inputLocked', (f) => !!this.flight || f());
    // a hero as a person of a mission, never beside himself
    on(g, 'spawnNpc', (f, req) => { const id = f(req); if (heroOf(req.npcId) === this.active) this.doubles(); return id; });
    on(g, 'headOf', (f, n) => (n && n.asHero ? g.heroHead() : f(n)));
    const N = g.hub.npcs, as = (id) => { const n = g.npcs.get(id); return !!(n && n.asHero); };
    on(N, 'position', (f, id) => (as(id) ? g.hub.world.playerPosition() : f(id)));
    on(N, 'exists', (f, id) => as(id) || f(id));
    // the prompt and the button for a change the mission asks for; the hero's name on another one's mission
    on(g, 'updatePrompt', (f) => {
      f(); if (g.inputLocked()) return;
      const to = this.switchWanted(); if (to) { g.hud.prompt('E', `${this.w('play')}: ${this.name(to)}`); return; }
      const id = g.triggers.offered; const d = id && (g.runner.missions[id] || (g.triggers.missions && g.triggers.missions[id]) || (g.campaign && g.campaign.meta(id))); const mh = d && missionHero(d, this.active);
      if (mh && mh !== this.active) { this.prepare(mh); if (g.hud.lastPrompt && !g.hud.lastPrompt.includes(this.name(mh))) g.hud.prompt('E', `${g.hud.lastPrompt} · ${this.name(mh)}`); }
    });
    on(g, 'interact', (f) => { const to = !g.inputLocked() && !g.triggers.offered && this.switchWanted(); if (to) { g.sys.switchHero(to); return true; } return f(); });
    on(h, 'contextAction', (f) => (this.switchWanted() && !h.mount.riding && !h.mount.driving ? 'mission' : f()));
    // the blips: the colour and the shape of the mission's hero (doc 11 C1.6)
    on(g.hud, 'setBlip', (f, id, b) => { if (b && b.kind === 'giver') { const m = g.runner.missions[b.missionId] || (g.campaign && g.campaign.meta(b.missionId)); if (m) Object.assign(b, blipLook(m, this.active)); } return f(id, b); });
    on(g, 'updateMarkers', (f, t) => {
      f(t);
      for (const [id, m] of g.markers) { const b = g.hud.blips.get(id); if (!b || b.kind !== 'giver' || !b.color || m.userData.hc === b.color) continue; m.userData.hc = b.color; m.traverse((o) => { if (o.isMesh) o.material.color.set(b.color); }); }
    });
    // seen from less far (Vasanti); blows given and taken
    on(g, 'watcherSees', (f, w, p) => { const d = f(w, p); if (d === null || p || this.play.seen === 1) return d; if (d > 45 * this.play.seen) return null; return d < 15 ? d / this.play.seen : d; });
    on(g.sys, 'damage', (f, n, dmg, byHero, ...r) => f(n, byHero && this.play.hit !== 1 ? Math.round(dmg * this.play.hit) : dmg, byHero, ...r));
    on(h.melee, 'incoming', (f, a, ...r) => { const d = f(a, ...r);      // (all of it: the kind of blow too, tactics.js)
      return d > 0 && this.play.hurt !== 1 ? Math.round(d * this.play.hurt * 10) / 10 : d; });
    // the town's talk names the Sainik (echoes_words.js): what the other two do is counted, not cried out in his name (OURS)
    if (g.echoes) on(g.echoes, 'add', (f, kind, o = {}) => f(kind, this.active === FIRST ? o : { ...o, quiet: true }));
    // every frame: the wheel slows the time, the camera at this one's height
    on(h, 'move', (f, dt) => {
      const r = f(dt);
      if (this.wheel.open) { this.holdWheel(); h.timeScale = Math.min(h.timeScale, SWITCH.wheelTime); } else if (this.focus) h.timeScale = Math.min(h.timeScale, FOCUS.time);
      const c = g.c.hero.rig; if (this.bodyId !== this.body0 && c && !h.view.first) this.c.state.camLift += (c.height - HEIGHT0) * 0.93;
      return r;
    });
    on(h, 'update', (f, dt, real = dt) => { const r = f(dt, real); me.tick(real); return r; });
    on(h.acts, 'actions', (f, ctx, a, b, P, D, T, Rl) => {
      if (this.wheel.open) return true;
      if (this.buttons(P, D, T)) return true;
      return f(ctx, a, b, P, D, T, Rl);
    });
    on(h.acts, 'layout', (f, L, act, c) => {
      f(L, act, c);
      if (this.wheel.open) { for (const k of Object.keys(L)) delete L[k]; return; }
      if (this.focusShown() && !h.bow.aiming) L.third = ['sfocus', 'dhyana', this.focus ? `${this.w('focus')} ${Math.max(1, Math.ceil((this.focusMeter / 100) * FOCUS.secs))}` : this.w('focus')];
      if (this.count() > 1 && !g.runner.busy && !h.mount.riding && !h.mount.driving && (innerWidth >= 740 || c.trayOpen)) L.heroes = ['heroes', 'heroes', this.w('button')];
    });
    on(h, 'key', (f, e) => { const r = f(e); return r || this.wheel.open || (this.count() > 1 && /^(F5|F6|F7|AltLeft|AltRight)$/.test(e.code)) || (e.code === 'CapsLock' && this.canFocus()); });
    on(h, 'back', (f) => { if (this.wheel.open) { this.wheel.show(false); return true; } return f(); });
  }
  focusShown() { return this.canFocus() && (this.focus || this.focusMeter >= 8); }
  buttons(P, D, T) {
    const inp = this.h.input; void T;
    if (this.canFocus() && (P('k:CapsLock') || P('t:sfocus') || (D('p:10') && P('p:11')) || (D('p:11') && P('p:10')))) { this.setFocus(!this.focus); return true; }
    if (this.count() < 2) return false;
    for (const [k, id] of Object.entries(KEYS)) if (P('k:' + k)) { this.go(id); return true; }
    if (P('t:heroes')) return this.openWheel(true);
    if (P('k:AltLeft') || P('k:AltRight')) { this.holdBy = P('k:AltLeft') ? 'k:AltLeft' : 'k:AltRight'; return this.openWheel(false); }
    // the pad: d-pad down held is the gestures (acts.js), so the wheel is LB + d-pad down (OURS)
    if (D('p:4') && P('p:13')) { inp.eat('p:13'); this.holdBy = 'p:4'; return this.openWheel(false); }
    return false;
  }
  // the open wheel, held: the stick or the arrows point, letting go takes the one picked
  holdWheel() {
    const inp = this.h.input, W = this.wheel, g = this.g;
    if (g.inputLocked() || !this.ui || this.ui.mode !== 'play') { W.show(false); return; }
    const ax = inp.pad.axes, st = Math.hypot(ax[2], ax[3]) > 0.5 ? [ax[2], ax[3]] : Math.hypot(ax[0], ax[1]) > 0.5 ? [ax[0], ax[1]] : null; if (st) W.pickAt(Math.atan2(st[0], -st[1]));
    const P = (n) => inp.pressed(n);
    if (P('k:ArrowLeft') || P('k:KeyA') || P('p:14')) W.setPick('p_sainik'); if (P('k:ArrowUp') || P('k:KeyW') || P('p:12')) W.setPick('p_bhanu'); if (P('k:ArrowRight') || P('k:KeyD') || P('p:15')) W.setPick('p_vasanti');
    if (P('p:1') || P('k:Escape')) { W.show(false); return; }
    if (P('p:0') || P('k:Enter')) { W.letGo(); return; }
    if (!W.sticky && !inp.down(this.holdBy)) W.letGo();
  }
  listen() {
    const b = this.g.bus, g = this.g;
    b.on('MissionStarted', (e) => this.onStarted(g.runner.missions[e.missionId] || g.def));
    b.on('MissionEnded', () => { this.leftIn = {}; this.clearFigures(); });
    // a scene that hands over to another hero (ch13 The Envoys' Road): when it has been watched
    b.on('ObjectiveCompleted', (e) => {
      const ctx = g.runner.ctx; if (!ctx) return;
      for (const s of ctx.def.stages) for (const o of s.objectives || []) if (o.id === e.objectiveId && o.type !== 'wait' && o.params && heroOf(o.params.switch_to)) { this.missionSwitch(o.params.switch_to, o); return; }
    });
  }
  // once a frame, after everything
  tick(real) {
    this.tickPlay(real);
    this.t1 = (this.t1 || 0) + real; if (this.t1 < 0.5) return; this.t1 = 0;
    this.doubles(); this.tickFigures(); this.greet();
    // the card of a change of hero ("You are Bhanu ...") does not stay over a battle once he is down on the field
    if (!this.flight && this.g.army && /^(clash|push|hold|fall_back|rout)$/.test(this.g.army.state) && this.wheel.cardEl.classList.contains('on')) { clearTimeout(this.wheel.cardT); this.wheel.cardOff(); }
    if (this.greeted !== undefined && (this.h.ctxNow === 'melee' || this.h.ctxNow === 'bow' || (this.g.army && this.g.army.on && this.g.army.state !== 'none'))) { this.greeted = undefined; this.wheel.cardOff(); }      // a fight begins: out of the way
  }
  // the first hero says who he is when the player first has him in hand (the others with their first change)
  greet() {
    const g = this.g, u = this.ui, k = 'hero.met.' + this.active;
    if (g.flags.get(k) || this.flight || !u || u.mode !== 'play' || g.inputLocked() || g.coldOpen || (g.autopilot && g.autopilot.on)) { this.metT = 0; return; }
    if (g.hub.missionLog.passed.size) { g.flags.set(k, true); return; }            // a game under way knows him
    if (g.hud.render.sub || (g.hud.cardLeft || 0) > 0 || g.hud.screen.classList.contains('on')) { this.metT = 0; return; }
    // not into a fight, a shot or a lesson: the card lay over the fight and over Roll and Block
    if (this.h.ctxNow !== 'foot' || g.hud.hintBox.classList.contains('on') || g.hud.teaserBox.classList.contains('on')) { this.metT = 0; return; }
    // nor in a battle: the armies on the field, or a foe near (the card covered him in chapter 14's first clash)
    if ((g.army && g.army.on && g.army.state !== 'none') || (g.sys && g.sys.foes && g.sys.foes().some((x) => !x.gone && x.pos && x.pos.distanceTo(g.heroF0()) < 40))) { this.metT = 0; return; }
    if ((this.metT += 1) < 3) return;
    this.wheel.card(this.card(this.active), this.lines(this.active).lines, 5); this.greeted = true;
  }

  // ======================================================================= the saves (session.js)
  // a new game, back to the title: the Sainik with nothing of the others
  reset() {
    this.endFlight(); this.wheel.cardOff(); this.wheel.show(false); this.clearFigures(); this.leftIn = {}; this.recs = {}; this.focusMeter = 100; this.lastAuto = 0;
    if (this.active !== FIRST) { this.letGo(); this.active = FIRST; this.g.hub.world.heroId = FIRST; this.switches++; this.put(FIRST, startRecord(FIRST)); this.g.items.clear(); this.g.money = 0; this.g.onItems(); this.recs = {}; this.applyPlay(); this.doubles(); }
    return this.wearBody();
  }
  // body.heroes and the active one of a save of now; place: where the save stands (the mission's checkpoint)
  toSave(place) {
    const out = {}, cp = this.g.runner.busy ? this.g.runner.cp || this.g.runner.startCp : null; let active = this.active, live = this.take(), recs = this.recs;
    // the hero changed since the checkpoint the save keeps: the save is the checkpoint's hero's
    if (cp && cp.hero && cp.hero !== active) { active = cp.hero; live = cp.rec; recs = cp.others || {}; }
    for (const id of HEROES) { const r = id === active ? { ...live, place } : recs[id]; if (r) out[id] = toEntry(id, r, this.chapter); }
    return { active, heroes: out };
  }
  // before the save's numbers are read: who is played, and what the others have.  Returns the active one's entry
  fromSave(save) {
    const { active, recs } = readHeroes(save); const e = recs[active];
    if (active !== this.active) { this.active = active; this.g.hub.world.heroId = active; this.switches++; }
    this.recs = recs; delete this.recs[active];
    if (!e.armsKept && this.g.flags.get('econ.kit')) e.arms = this.g.flags.get('econ.kit');      // a save from before: his weapons
    this.put(active, e); this.applyPlay(); this.doubles(); this.wearBody();
    return e;
  }
  async settle() { let p = null; while (p !== this.bodyP) { p = this.bodyP; await p; } return true; }

  testApi() {
    const t = this;
    return {
      state: () => ({ active: t.active, body: t.bodyId, height: +t.g.c.hero.rig.height.toFixed(3), roots: t.g.c.hero.obj.children.filter((o) => o === t.g.c.hero.rig.root || /^(Armature|p_|root|Scene)/.test(o.name)).length, flying: t.flight ? t.flight.phase : null, wheel: t.wheel.open, card: t.wheel.cardEl.classList.contains('on') ? t.wheel.cardText : null,
        recs: Object.keys(t.recs), money: t.g.money, dharma: t.g.progress.dharma, items: Object.fromEntries(t.g.items), hp: t.g.sys.heroHp, own: t.h.weapons.own, back: t.h.weapons.back, waist: t.h.weapons.waist, current: t.h.weapons.current, attached: Object.fromEntries(Object.entries(t.h.weapons.attached).filter(([, a]) => a).map(([k, a]) => [k, a.id])), arms: t.g.flags.get('econ.kit') || null,
        figures: [...t.figures.keys()], jump: t.jump ?? null, unlocked: HEROES.filter((id) => t.unlocked(id)), focus: !!t.focus, meter: Math.round(t.focusMeter), left: t.leftIn, log: t.log.slice(-8), noFlight: !!t.noFlight, times: t.times.slice() }),
      npcs: () => [...t.g.npcs.values()].filter((n) => heroOf(n.npcId)).map((n) => ({ id: n.id, npc: n.npcId, asHero: !!n.asHero, gone: !!n.gone, shown: n.obj.visible, rig: !!n.rig, d: +flat(n.pos).distanceTo(flat(t.g.heroF0())).toFixed(1) })),
      why: (id) => t.why(id), go: (id) => t.go(id), goDone: () => t.goP || null, openWheel: (s) => t.openWheel(s), wheelItems: () => t.wheelItems().map(({ el, ...x }) => x), place: (id) => t.placeNow(id), pick: (id) => t.wheel.setPick(id),
      switchTo: (id) => t.g.sys.switchHero(id), wanted: () => t.switchWanted(), settle: () => t.settle(), fly: (on) => { t.noFlight = !on; }, rec: (id) => t.recs[id] || null, setFocus: (on) => t.setFocus(on), meter: (n) => { t.focusMeter = n; },
      times: () => t.times.slice(), save: () => t.toSave(null), play: () => ({ ...t.play, choke: TAKEDOWN.choke, seeM: HEAT.seeM, turnK: t.h.mount.turnK }), quiet: () => { for (const id of HEROES) t.g.flags.set('hero.met.' + id, true); },
    };
  }
}
