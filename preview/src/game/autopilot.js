// TEST ONLY: a player bot that plays the loaded mission by itself, through the real rules of mission.js: it moves
// (or, for long roads, teleports) the hero, talks to people with the same interact() as the E key, picks answers,
// skips cutscene lines, picks things up by walking onto them, shoots with the archery code, strikes foes with the
// health model of systems.js, drives along, plays the minigames through their own input.  It never marks an
// objective done itself.  On by ?autopilot=1 or window.__preview.game.autopilot({...}) (test_all_missions.mjs).
//
// Speed-up for computers without a GPU: several logic steps per frame (opts.simPerFrame seconds of game time in
// steps of opts.step), and no drawing while it plays (main.js asks skipRender()) except when the test asks for a
// picture (renderFrames).  What it did and where it got stuck is in status() for the report.
import * as THREE from 'three';
import { OBJECTIVES, flatM } from './mission.js';
import { SPEED } from './systems.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const flat = (v) => V(v.x, 0, v.z);
const P = (def, k) => (def && def.params && def.params[k] !== undefined ? def.params[k] : undefined);
const LONG_M = 1500;         // a road longer than this is skipped (as the engine's "skip journey"), recorded

export class Autopilot {
  constructor(game, opts = {}) {
    this.g = game; this.on = true; this.paused = false;
    this.opts = { simPerFrame: 1.5, step: 0.1, choice: 0, retries: 2, stuckSimS: 900, realMsPerFrame: 60, ...opts };
    this.status = 'starting'; this.why = null; this.simT = 0; this.frames = 0; this.renderLeft = 2;
    this.fails = []; this.notes = new Map(); this.teleports = 0; this.skippedKm = 0; this.cool = new Map();
    this.started = false; this.startMode = null; this.progressT = 0; this.sig = ''; this.choices = []; this.prereqs = [];
    this.shot = null; this.shotsTaken = new Set();       // with opts.pictures: it stops at the start, half way and the first fail for a picture
  }
  configure(o) { Object.assign(this.opts, o || {}); if (o && o.on === false) this.on = false; if (o && o.on === true) this.on = true; }
  note(k, v) { if (!this.notes.has(k)) this.notes.set(k, v); }

  // ---------------------------------------------------------------- main.js: draw this frame?
  skipRender() {
    if (!this.on) return false;
    if (this.renderLeft > 0) { this.renderLeft--; return false; }
    return true;
  }
  // ---------------------------------------------------------------- game.update: the frame's logic steps
  frame(dt) {
    this.frames++;
    if (this.paused || this.status === 'passed' || this.status === 'failed' || this.status === 'softlock') { this.g.step(this.paused ? 0 : dt); return; }
    const t0 = performance.now(); let sim = 0;
    while (sim < this.opts.simPerFrame && performance.now() - t0 < this.opts.realMsPerFrame) {
      const st = this.opts.step;
      try { this.decide(st); } catch (e) { this.why = 'autopilot error: ' + (e && e.message); this.g.hub.log(this.why); }
      if (this.paused) break;
      this.g.step(st); sim += st; this.simT += st;
      this.watch();
      if (this.status !== 'running' && this.status !== 'starting') break;
    }
  }
  // progress watch: the stage and the done objectives change, else after stuckSimS of game time it is a softlock
  watch() {
    const r = this.g.runner; const c = r.ctx;
    if (r.lastResult && r.lastResult.passed && (this.status === 'running' || this.status === 'starting')) { this.status = 'passed'; this.renderLeft = 3; return; }
    const km = this.g.hub.world.playerPosition();
    const sig = c ? `${Math.round(km.x * 20)},${Math.round(km.y * 20)}|${r.state}|${c.stageId}|${[...c.doneObjectives].join(',')}|${this.g.runner.dialogue.current || ''}|${this.g.sys.mg ? this.g.sys.mg.round : ''}|${this.g.sys.race ? this.g.sys.race.next : ''}` : r.state;
    if (sig !== this.sig) { this.sig = sig; this.progressT = this.simT; return; }
    if (this.simT - this.progressT > this.opts.stuckSimS && this.status === 'running') { this.status = 'softlock'; this.renderLeft = 3; this.g.hub.log('autopilot: no progress for ' + this.opts.stuckSimS + ' s: ' + this.why); }
  }
  // stop for a picture (the test takes it and calls pause(false)); once per kind
  picture(kind) {
    if (!this.opts.pictures || this.shotsTaken.has(kind)) return false;
    this.shotsTaken.add(kind); this.shot = kind; this.paused = true; this.renderLeft = Math.max(this.renderLeft, 3);
    return true;
  }
  ready(key, every) { const t = this.cool.get(key) ?? -1e9; if (this.simT - t < every) return false; this.cool.set(key, this.simT); return true; }

  // ---------------------------------------------------------------- what to do now
  decide(dt) {
    const g = this.g; const r = g.runner;
    if (!this.started) { this.start(); return; }
    if (g.failInfo) {
      if (this.picture('fail')) return;
      const c = r.ctx;
      this.fails.push({ stage: c ? c.stageId : null, failId: g.failInfo.failId, reason: g.failInfo.reason, at_s: Math.round(this.simT) });
      if (this.fails.length > this.opts.retries) { this.status = 'failed'; this.renderLeft = 3; return; }
      g.retry(); return;
    }
    if (r.state !== 'stage' || !r.ctx) return;
    this.status = 'running';
    if (this.picture('start')) return;
    const half = Math.max(2, Math.ceil((r.ctx.def.stages || []).length / 2));
    if (r.ctx.stagesReached.size >= half && this.picture('mid')) return;
    if (g.choice) { this.answerChoice(); return; }
    const d = r.dialogue;
    if (d.current && !d.waitingChoice) { if (this.ready('skip', 0.3)) g.bus.emit('SkipConversation', {}); this.why = 'skipping ' + d.current; return; }
    const sys = g.sys;
    if (sys.mg) { this.playMinigame(); return; }
    if (sys.board) { this.playBoard(); }
    if (r.phase !== 'running') { this.why = 'stage actions running (' + r.phase + ')'; return; }
    const act = r.tracker.active.filter((o) => o.state === 'active');
    const req = act.filter((o) => !o.def.optional);
    let o = req[0] || null;
    if (!o) { this.why = act.length ? 'only optional objectives open' : 'waiting for the stage to end'; return; }
    // an objective whose rule is met but done_when is not: try to help its condition, else wait; after 20 game
    // seconds work on another open objective meanwhile (a stage that ends on "any" objective has alternatives)
    if (o.ruleMet && o.def.done_when) {
      this.helpCondition(o.def.done_when, o, dt);
      o.apWait = (o.apWait || 0) + dt;
      const open = (x) => x !== o && !(x.ruleMet && x.def.done_when);
      const alt = o.apWait > 20 && (req.find(open) || (r.ctx.stage.complete_when === 'any' ? act.find(open) : null));
      if (!alt) { this.why = `${o.def.id}: waiting for done_when ${JSON.stringify(o.def.done_when).slice(0, 160)}`; return; }
      this.note('alt:' + o.def.id, `${o.def.id} waits for done_when (nothing the bot does sets it); went on with ${alt.def.id}`);
      o = alt;
    }
    const fn = this['do_' + o.def.type];
    if (!fn) { this.why = `no autopilot for objective type ${o.def.type}`; this.note('unsupported:' + o.def.type, this.why); return; }
    fn.call(this, o, dt);
  }
  start() {
    const g = this.g; const def = g.def; const t = def.trigger || {};
    const place = t.location ?? def.giver?.location;
    if (!this.startT) {
      // test setup: one mission alone has none of the story before it, so its requirements (earlier missions passed,
      // flags) are given first, and said so in the report (prereqs); hours and kings' men are left as they are
      const c0 = g.triggers.ctxFor(def);
      for (const r of (def.availability || {}).requires || []) if (!c0.eval(r)) this.satisfy(r, c0, 'start');
    }
    if (!this.startT) this.startT = this.simT;
    if ((t.type === 'enter_blip' || t.type === 'enter_area') && place && this.simT - this.startT < 4) {
      if (g.triggers.available.has(def.id)) {
        this.near(place, Math.min(1, (t.radius_m || 3) * 0.4), 'start blip');
        if (g.triggers.offered === def.id) { g.interact(); }
      }
      if (g.runner.state === 'idle') return;
      this.startMode = 'start blip (E)';
    } else if (g.runner.state === 'idle') {
      const a = def.availability || {}; const c = g.triggers.ctxFor(def);
      const why = (a.requires || []).filter((x) => !c.eval(x)).map((x) => JSON.stringify(x)).join(' ');
      // the trigger cannot fire in a test of one mission (earlier missions not passed, a message, a random spot): start it directly
      if (place) this.near(place, 2, 'giver');
      this.startMode = `direct (trigger ${t.type || 'none'}${why ? '; not available: ' + why.slice(0, 200) : ''})`;
      if (!g.triggers.accept(def.id)) { this.why = 'the mission did not start'; return; }
    }
    this.started = true; this.status = 'running';
  }
  speaker() {
    const d = this.g.runner.dialogue; const c = d.cur; if (!c) return null;
    const line = c.conv.lines[Math.min(d.line, c.conv.lines.length - 1)];
    return line && line.speaker && line.speaker !== 'hero' && line.speaker !== 'narrator' ? line.speaker : null;
  }
  // make a condition true the way the story would have (missions passed, flags set); false when it cannot
  satisfy(cond, c, why) {
    const g = this.g; if (!cond) return true;
    if (cond.type === 'all') return (cond.of || []).every((x) => c.eval(x) || this.satisfy(x, c, why));
    if (cond.type === 'any') return (cond.of || []).some((x) => c.eval(x)) || (cond.of || []).some((x) => this.satisfy(x, c, why));
    if (cond.type === 'mission_passed') { g.runner.log.markPassed(cond.mission, { test: true }); this.prereqs.push(`${why}: ${cond.mission} counted as passed`); return true; }
    if (cond.type === 'flag') { const v = cond.equals ?? true; g.hub.flags.set(cond.flag, v); this.prereqs.push(`${why}: flag ${cond.flag} = ${JSON.stringify(v)}`); return true; }
    this.prereqs.push(`${why}: cannot give ${JSON.stringify(cond).slice(0, 120)}`); return false;
  }
  answerChoice() {
    const g = this.g; let list = g.choice.choices || [];
    if (!list.length) {
      // every answer needs something the story would have given (a side, a prep mission): give the first one's
      const c = g.runner.ctx; const conv = c && c.conversation(g.choice.conversation);
      const all = (conv && conv.choices) || [];
      const pick = all[this.opts.choice % Math.max(1, all.length)];
      if (!pick || !this.ready('choice', 0.3)) return;
      this.satisfy(pick.requires, c, `answer ${conv.id}:${pick.id}`);
      this.note('choice-req:' + conv.id, `${conv.id}: no answer was open (each needs an earlier choice or mission); the first one's requirement was given`);
      this.choices.push(`${conv.id}: ${pick.id} (requirement given)`);
      g.choose(pick.id); return;
    }
    if (!this.ready('choice', 0.3)) return;
    const pick = list[this.opts.choice % list.length];
    this.choices.push(`${g.choice.conversation}: ${pick.id}`);
    g.choose(pick.id);
  }
  playMinigame() {
    const mg = this.g.sys.mg;
    if (mg.kind === 'recite') { if (this.ready('recite', 0.3)) this.g.sys.answer(mg.words[mg.round]); return; }
    if (mg.pos >= mg.zone[0] + 0.02 && mg.pos <= mg.zone[1] - 0.02 && this.ready('press', 0.2)) this.g.sys.press();
  }
  playBoard() {
    const sys = this.g.sys; const b = sys.board; if (!this.ready('board', 0.3)) return;
    if (b.kind === 'approaches') {
      const pick = b.list.find((a) => a.ok) || b.list[this.opts.choice % Math.max(1, b.list.length)];
      if (pick) { this.choices.push(`approach: ${pick.id}${pick.ok ? '' : ' (its prep missions not passed)'}`); sys.pickApproach(pick.id); }
    } else if (b.kind === 'crew') {
      const c = this.g.runner.ctx; const r = b.roles.find((x) => !c.crew.has(x.role));
      if (r && r.candidates && r.candidates.length) { const n = r.candidates[0].npc; this.choices.push(`crew ${r.role}: ${n}`); sys.pickCrew(r.role, n); }
    } else if (b.kind === 'switch') sys.switchHero(b.hero);
  }

  // ---------------------------------------------------------------- moving
  // the frame-0 position (game.js) of a place, a person or a thing
  posOf(id) {
    const g = this.g; if (!id) return null;
    const n = g.npcByMission(id); if (n && !n.gone) return n.pos.clone();
    const c = g.runner.ctx || g.runner.lastCtx; const km = c ? c.positionOf(id) : (id.startsWith('loc_') ? g.location(id) : null);
    return km ? g.onGround(g.kmToF0(km)) : null;
  }
  // put the hero at p (frame 0); a jump, not a walk
  jump(p) {
    const g = this.g; const q = p.clone(); g.onGround(q);
    g.state.pos.copy(g.sceneOf(q)); g.state.vy = 0; g.state.speed = 0;
    this.teleports++;
  }
  // go next to a place / person (within r metres); far: in one jump
  near(id, r, why) {
    const p = this.posOf(id); if (!p) { this.why = `${why}: no position for ${id}`; return false; }
    const hero = this.g.heroF0(); const d = flat(p).distanceTo(flat(hero));
    if (d <= r) return true;
    const dir = flat(hero).sub(flat(p)); if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0); dir.normalize();
    let q = p.clone().addScaledVector(dir, Math.max(0, r * 0.6));
    if (this.g.world.heightAt(this.g.sceneOf(q), false) !== null) q = this.g.free(q, r + 1.5, 0.3);
    this.jump(q); this.face(p);
    return false;
  }
  face(p) { const g = this.g; const h = g.heroF0(); g.state.yaw = g.state.camYaw = Math.atan2(p.x - h.x, p.z - h.z); }
  // travel toward p at a speed (m/s); roads over LONG_M are skipped to their last 200 m (recorded)
  travel(p, speed, dt, stop = 0, why = '') {
    const g = this.g; const hero = g.heroF0();
    const to = flat(p).sub(flat(hero)); const len = to.length();
    if (len <= stop) return true;
    if (len > LONG_M) {
      const q = p.clone().addScaledVector(to.normalize(), -Math.min(200, len - stop)); this.skippedKm += (len - 200) / 1000;
      this.note('journey', 'roads over 1.5 km are skipped to their last 200 m (as the engine\'s skip journey)');
      this.jump(q); return false;
    }
    const s = Math.min(len - stop, speed * dt);
    const q = hero.clone().addScaledVector(to.normalize(), s); g.onGround(q);
    g.state.pos.copy(g.sceneOf(q)); g.state.speed = speed;
    g.state.yaw = g.state.camYaw = Math.atan2(to.x, to.z);
    this.why = `${why} ${Math.round(len)} m to go`;
    return false;
  }
  speedFor(o) {
    if (this.g.sys.vehicle || o.def.type === 'drive_chariot' || o.def.type === 'race') return SPEED.chariot;
    if (P(o.def, 'walk_only') || P(o.def, 'walk_pace') || P(o.def, 'slow')) return SPEED.walk;
    return SPEED.run;
  }
  placeOf(o) {
    const d = o.def; const it = (x) => x && x.startsWith('item_');
    return d.location ?? (d.target && d.target.startsWith('loc_') ? d.target : null) ?? (d.type === 'deliver' ? P(d, 'deliver_to') : null) ?? (it(d.target) ? null : d.target);
  }

  // ---------------------------------------------------------------- one handler per objective type
  do_go_to(o, dt) {
    const id = this.placeOf(o); const p = this.posOf(id);
    if (!p) { this.why = `${o.def.id}: no position for ${id}`; return; }
    const r = o.radius(5) * 0.5;
    if (flat(p).distanceTo(flat(this.g.heroF0())) > 60) { this.near(id, r, o.def.id); return; }      // to the place in one jump
    this.travel(p, this.speedFor(o), dt, r, o.def.id);
  }
  do_reach_unseen(o) { const id = this.placeOf(o); if (!this.near(id, o.radius(3) * 0.5, o.def.id)) this.why = `${o.def.id}: to ${id} unseen`; }
  do_deliver(o, dt) {
    const d = o.def; const g = this.g; const item = d.target && d.target.startsWith('item_') ? d.target : null;
    if (item && g.hub.inventory.count(item) < o.count()) {
      const pk = g.sys.pickups.find((p) => !p.taken && p.itemId === item);
      if (pk) { this.jump(pk.pos); this.why = `${d.id}: picking up ${item}`; return; }
      const coll = g.runner.tracker.active.find((x) => x.state === 'active' && x.def.type === 'collect' && x.def.target === item);
      if (coll) { this.do_collect(coll, dt); return; }
      this.why = `${d.id}: ${item} is not in hand and nothing in the mission gives it`; return;
    }
    this.do_go_to(o, dt);
  }
  do_talk_to(o) {
    const d = o.def; const g = this.g;
    const n = g.npcByMission(d.target) || [...g.npcs.values()].filter((x) => !x.gone && (x.group === d.target || g.runner.ctx.matches(d.target, x.id, x.npcId, null)))
      .sort((a, b) => (a.apTalked || 0) - (b.apTalked || 0))[0];       // a group: each one in turn
    if (!n) { this.why = `${d.id}: nobody to talk to for ${d.target}`; return; }
    this.talkTo(n, d.id);
  }
  talkTo(n, why) {
    const g = this.g; const h = g.heroF0();
    if (flat(n.pos).distanceTo(flat(h)) > 1.8) {
      let q = null;
      for (let k = 0; k < 12 && !q; k++) {
        const a = n.yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 6);
        const c = n.pos.clone().add(V(Math.sin(a) * 1.3, 0, Math.cos(a) * 1.3));
        const f = g.world.heightAt(g.sceneOf(c), false) !== null ? g.free(c, 0.6, 0.3) : c;
        if (flat(f).distanceTo(flat(n.pos)) < 1.9 && flat(f).distanceTo(flat(n.pos)) > 0.7) q = f;
      }
      this.jump(q || n.pos.clone().add(V(1.2, 0, 0)));
    }
    this.face(n.pos);
    if (this.ready('talk:' + n.id, 1.0)) {
      n.apTalked = (n.apTalked || 0) + 1;
      const best = g.nearestTalkable();
      if (best === n) g.interact();
      else {          // another person stood closer in front: the same event as E, for the wanted one
        g.bus.emit('TalkedTo', { entityId: n.id, npcId: n.npcId });
        this.note('talk-direct', 'talk: another person stood closer, the TalkedTo of E was sent for the wanted one');
      }
    }
    this.why = `${why}: talking to ${n.npcId || n.id}`;
  }
  conversationTarget(o) {
    const d = o.def; const c = this.g.runner.ctx;
    const conv = P(d, 'conversation') ?? (c.conversation(d.target) ? d.target : null);
    if (!conv || c.finishedConversations.has(conv) || c.choices.has(conv) || c.runner.dialogue.isQueuedOrPlaying(conv)) return false;
    if (d.target && d.target !== conv && (d.target.startsWith('npc_') || c.findSpawned(d.target))) { const n = this.g.npcByMission(d.target); if (n) { this.talkTo(n, d.id); return true; } }
    if (P(d, 'at') != null) { this.near(P(d, 'at'), 2, d.id); return true; }
    return false;
  }
  do_watch_cutscene(o) { if (!this.conversationTarget(o)) this.why = `${o.def.id}: watching`; }
  do_choose(o) { if (!this.conversationTarget(o)) this.why = `${o.def.id}: waiting for the choice`; }
  do_collect(o) {
    const g = this.g;
    const mine = g.sys.pickups.filter((p) => !p.taken && p.objectiveId === o.def.id);
    const arrows = g.spent ? g.spent.pickups.filter((x) => !x.taken) : [];
    const list = mine.length ? mine : arrows;
    if (!list.length) { this.why = `${o.def.id}: nothing to pick up for ${o.def.target}`; return; }
    this.jump(list[0].pos); this.why = `${o.def.id}: picking up (${list.length} left)`;
  }
  do_hit_targets(o) {
    const g = this.g; const a = g.arch;
    if (!a) { this.why = `${o.def.id}: no archery round`; return; }
    if (a.left <= 0 || a.inFlight > 0) { this.why = `${o.def.id}: arrows in flight`; return; }
    if (!this.ready('shot', 0.6)) return;
    const near = g.rangeAt && flat(g.rangeAt).distanceTo(flat(g.heroF0())) < 60 && !g.straw.some((s) => s.temp);
    if (near && flat(g.rangeAt).distanceTo(flat(g.heroF0())) > 3) this.jump(g.rangeAt.clone().addScaledVector(g.rangePerp, -1.2));
    // stand-in butts: back to the line they were set up from (another objective may have moved the hero since)
    const spot = g.sys.targetSpot; if (spot && flat(spot).distanceTo(flat(g.heroF0())) > 3) this.jump(spot);
    const k = (a.total - a.left) % Math.max(1, g.straw.length); const t = g.straw[k];
    if (!t) { this.why = `${o.def.id}: no targets`; return; }
    g.aimOverride = () => g.sceneOf(t.pos).add(V(0, 1.25, 0));
    g.state.yaw = g.state.camYaw = Math.atan2(t.pos.x - g.heroF0().x, t.pos.z - g.heroF0().z);
    a.draw = 1; g.shoot(); g.aimOverride = null;
    this.why = `${o.def.id}: shooting (${a.hits} hits, ${a.left} arrows left)`;
  }
  do_minigame(o) {
    const g = this.g;
    if (g.arch && g.arch.objectiveId === o.def.id) { this.do_hit_targets(o); return; }
    this.why = `${o.def.id}: waiting for the minigame ${o.def.minigame ?? P(o.def, 'kind')}`;
  }
  do_recite(o) { if (o.def.target && this.g.npcByMission(o.def.target)) this.near(o.def.target, 2.5, o.def.id); this.why = `${o.def.id}: reciting`; }
  do_wait(o) {
    const d = o.def; const sys = this.g.sys;
    const hero = P(d, 'switch_to'); if (hero && this.g.hub.world.heroId !== hero) sys.switchHero(hero);
    const days = Number(P(d, 'game_days')) || 0;
    if (days > 0 && this.ready('rest', 2)) { sys.restDay(); this.note('rest', 'wait game_days: the autopilot rests a day'); }
    this.why = `${d.id}: waiting`;
  }
  guard(o, dt) {
    const d = o.def; const g = this.g;
    const foe = g.sys.foes().sort((a, b) => flat(a.pos).distanceTo(flat(g.heroF0())) - flat(b.pos).distanceTo(flat(g.heroF0())))[0];
    if (foe && flat(foe.pos).distanceTo(flat(g.heroF0())) < 25) { this.fight(foe); return; }
    const at = d.target && !d.target.startsWith('loc_') ? d.target : d.location;
    if (at) this.near(at, 3, d.id);
    this.why = `${d.id}: holding on (${Math.round(o.elapsed)} / ${Math.round(o.durationS)} s)`;
    void dt;
  }
  do_defend(o, dt) { this.guard(o, dt); }
  do_survive(o, dt) { this.guard(o, dt); }
  fight(foe) {
    const g = this.g; const h = g.heroF0();
    if (flat(foe.pos).distanceTo(flat(h)) > 2.0) { const dir = flat(h).sub(flat(foe.pos)); if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0); this.jump(foe.pos.clone().addScaledVector(dir.normalize(), 1.3)); }
    this.face(foe.pos);
    // to kill only when the objective needs him dead (its done_when asks npc_dead / entity_destroyed), else he goes down
    const o = g.runner.tracker.active.find((x) => x.state === 'active' && x.def.type === 'defeat' && g.sys.defeatEntities(x.def).includes(foe));
    const lethal = !!(o && /npc_dead|entity_destroyed/.test(JSON.stringify(o.def.done_when || '')));
    if (this.ready('strike', 0.5)) g.sys.strike(foe, lethal);
    this.why = `fighting ${foe.npcId || foe.localId || foe.id} (hp ${Math.round(foe.hp ?? 100)})`;
  }
  do_defeat(o) {
    const g = this.g; const left = g.sys.defeatEntities(o.def).filter((x) => !x.down && !x.dead && !x.gone);
    if (!left.length) { this.why = `${o.def.id}: no ${o.def.target} left standing to defeat`; return; }
    this.fight(left[0]);
  }
  do_escort(o, dt) {
    const d = o.def; const g = this.g;
    const tgt = g.sys.entities(d.target)[0];
    if (!tgt) { this.why = `${d.id}: nobody to escort (${d.target})`; return; }
    const goal = this.posOf(d.location);
    if (!goal) { this.why = `${d.id}: no end place`; return; }
    // stay with the escorted: wait when he falls behind
    if (flat(tgt.pos).distanceTo(flat(g.heroF0())) > 8) { this.why = `${d.id}: waiting for ${d.target}`; return; }
    this.travel(goal, Math.min(this.speedFor(o), g.sys.vehicle ? SPEED.chariot : SPEED.run), dt, 0.5, d.id);
  }
  do_follow(o, dt) {
    const d = o.def; const g = this.g; const tgt = g.sys.entities(d.target)[0];
    if (!tgt) { this.why = `${d.id}: nobody to follow (${d.target})`; return; }
    const lead = tgt.lead; const goal = lead && lead.goal ? g.onGround(g.kmToF0(lead.goal)) : this.posOf(d.location);
    const behind = goal ? flat(tgt.pos).sub(flat(goal)) : V(1, 0, 0); if (behind.lengthSq() < 1e-6) behind.set(1, 0, 0);
    const catchM = Number(P(d, 'catch_m')) || 0;
    const keep = catchM ? catchM * 0.5 : Math.max(3, Number(P(d, 'min_distance_m')) || Number(P(d, 'min_m')) || Number(P(d, 'min_gap_m')) || Number(P(d, 'keep_distance_m')) || 4);
    const want = tgt.pos.clone().addScaledVector(behind.normalize(), catchM ? keep : Math.min(keep + 1, 9));
    if (flat(want).distanceTo(flat(g.heroF0())) > 30) this.jump(want); else this.travel(want, SPEED.chariot * 1.2, dt, 0.3, d.id);
    // long roads: the led one is skipped along too (the engine's skip journey takes the followed target)
    if (goal && flat(tgt.pos).distanceTo(flat(goal)) > LONG_M) { g.sys.moveThing(tgt, g.onGround(goal.clone().addScaledVector(behind, 200))); this.note('journey', 'roads over 1.5 km are skipped to their last 200 m (as the engine\'s skip journey)'); }
    this.why = `${d.id}: following ${d.target}`;
  }
  do_drive_chariot(o, dt) {
    if (!this.g.runner.ctx.playerVehicle) this.g.sys.mount(o.def);
    this.do_go_to(o, dt);
  }
  do_race(o, dt) {
    const g = this.g; const r = g.sys.race;
    if (!r) { this.why = `${o.def.id}: no race running`; return; }
    const mark = r.route[r.next]; if (!mark) { this.why = `${o.def.id}: finished, waiting`; return; }
    const p = g.onGround(g.kmToF0(mark.km));
    this.travel(p, SPEED.chariot, dt, 6, `${o.def.id} mark ${r.next + 1}/${r.route.length}`);
  }
  // done_when helpers: move away for distance_greater, closer for distance_less
  helpCondition(c, o, dt) {
    if (!c) return;
    if (c.type === 'all' || c.type === 'any') { for (const x of c.of || []) this.helpCondition(x, o, dt); return; }
    if (c.type === 'distance_greater' || c.type === 'distance_less') {
      const other = this.posOf(c.npc ?? c.location ?? c.entity); if (!other) return;
      const h = this.g.heroF0(); const dir = flat(h).sub(flat(other)); if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0); dir.normalize();
      const want = c.type === 'distance_greater' ? c.meters + 10 : Math.max(0.5, c.meters * 0.5);
      this.travel(other.clone().addScaledVector(dir, want), SPEED.run, dt, 0.5, 'done_when distance');
    }
  }

  // ---------------------------------------------------------------- for the test
  api() {
    const self = this;
    return {
      status: () => self.report(),
      pause: (p = true) => { self.paused = p; if (!p) self.shot = null; },
      render: (n = 2) => { self.renderLeft = Math.max(self.renderLeft, n); },
      configure: (o) => self.configure(o),
      peek: (fn) => fn(self.g),          // debugging from a test: autopilot().peek((g) => g.arch)
    };
  }
  report() {
    const g = this.g; const r = g.runner; const c = r.ctx || r.lastCtx;
    const unknown = [...new Set(g.log.filter((l) => /unknown (objective type|action|condition type)/.test(l)).map((l) => l.replace(/^\[mission [^\]]+\] /, '')))];
    const active = r.ctx ? r.tracker.active.map((o) => ({ id: o.def.id, type: o.def.type, state: o.state, optional: !!o.def.optional })) : [];
    return {
      status: this.status, why: this.why, paused: this.paused, shot: this.shot, startMode: this.startMode, mission: r.state, stage: c ? c.stageId : null, stages: c ? [...c.stagesReached] : [],
      objectives: active, done: c ? [...c.doneObjectives] : [], fails: this.fails, result: r.lastResult,
      simSeconds: Math.round(this.simT), frames: this.frames, teleports: this.teleports, skippedKm: Math.round(this.skippedKm * 10) / 10,
      choices: this.choices.slice(-20), prereqs: this.prereqs.slice(0, 30), notes: Object.fromEntries(this.notes), unknown, gaps: g.sys.gaps, sys: g.sys.state(),
      log: g.log.slice(-25),
    };
  }
}
export const KNOWN_TYPES = Object.keys(OBJECTIVES);
void flatM;
