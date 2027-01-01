// TEST ONLY: a player bot that plays the loaded mission by itself, through the real rules of mission.js: it moves
// (or, for long roads, teleports) the hero, talks to people with the same interact() as the E key, picks answers,
// skips cutscene lines, picks things up by walking onto them, shoots with the archery code, strikes foes with the
// health model of systems.js, drives along, plays the minigames through their own input.  It never marks an
// objective done itself.  On by ?autopilot=1 or window.__preview.game.autopilot({...}) (test_all_missions.mjs).
//
// Speed-up for computers without a GPU: several logic steps per frame (opts.simPerFrame seconds of game time in
// steps of opts.step), and no drawing while it plays (main.js asks skipRender()) except when the test asks for a
// picture (renderFrames).  What it did and where it got stuck is in status() for the report.
// opts.honest (test_opening.mjs, how long a mission takes a player): no jumps at all, however long the road (it walks,
// runs or, after a runner, sprints there at the speed the hero may go, e.g. a walk with the bow bundle), cutscenes play to their end (talk while
// walking plays on), about 3 s to read an answer, 2 s between shots.  Its game time is the player's time.
// Every step in both modes is taken by the hero's own tests (walls, fences, people, water) on a way planned round the
// walls, and no jump goes where the player could not walk: autopilot_walk.js.  report().mode says which mode it was.
import * as THREE from 'three';
import { OBJECTIVES, flatM, isChase, routeEnd, between } from './mission.js';
import { SPEED } from './systems.js';
import { Feet } from './autopilot_walk.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const flat = (v) => V(v.x, 0, v.z);
const P = (def, k) => (def && def.params && def.params[k] !== undefined ? def.params[k] : undefined);
const LONG_M = 1500;         // a road longer than this is skipped (as the engine's "skip journey"), recorded; never with opts.honest
const SPRINT = 6.6, SWIM = 1.5, OX = 2.8;      // the hero's sprint, and his swim (slow 1.15, fast 1.9; player/moves.js), a bullock cart (player/mount.js)

const STEP_DOWN = /^(go_to|talk_to|watch_cutscene|collect|deliver|choose|wait|minigame|defeat)$/;
export class Autopilot {
  constructor(game, opts = {}) {
    this.g = game; this.on = true; this.paused = false;
    this.opts = { simPerFrame: 1.5, step: 0.1, choice: 0, retries: 2, stuckSimS: 900, realMsPerFrame: 60, ...opts };
    this.status = 'starting'; this.why = null; this.simT = 0; this.frames = 0; this.renderLeft = 2;
    this.fails = []; this.notes = new Map(); this.teleports = 0; this.skippedKm = 0; this.cool = new Map();
    this.started = false; this.startMode = null; this.progressT = 0; this.sig = ''; this.choices = []; this.prereqs = [];
    this.feet = new Feet(this);
    this.shot = null; this.shotsTaken = new Set();       // with opts.pictures: it stops at the start, half way and the first fail for a picture
  }
  configure(o) { Object.assign(this.opts, o || {}); if (o && o.on === false) this.on = false; if (o && o.on === true) this.on = true; }
  // The campaign (opts.campaign, test_campaign.mjs): one story mission after the other, as the campaign shows them
  // (campaign.js next()), each started at its blip like a player would; opts.until: stop before this mission id;
  // opts.plan: { conversation id: choice id } for the answers that matter (the side in ch10, the night in ch17)
  campaignNext() {
    const g = this.g; const cam = g.campaign; if (!cam) { this.status = 'failed'; this.why = 'no campaign'; return false; }
    if (g.endingRunning) { this.status = 'ending'; this.renderLeft = 3; return false; }
    if (g.acts && g.acts.busy()) return false;          // (the next act of a big mission begins by itself)
    if (g.passShown && !g.endingRunning) { g.hud.failScreen(null); g.passShown = false; g.passResult = null; return false; }
    // a story mission already running when the campaign autopilot is switched on (New game starts the first): play it
    const run = g.runner.busy && g.runner.ctx ? g.runner.ctx.def : null;
    if (run && this.picked !== run.id && g.runner.state === 'stage') {
      this.played = (this.played || []); this.played.push(run.id); this.picked = run.id; this.oldResult = g.runner.lastResult;
      Object.assign(this, { started: true, fails: [], status: 'running', startMode: 'already running', progressT: this.simT, sig: '' });
      return true;
    }
    if (g.passResult || g.runner.busy || g.runner.dialogue.current) return false;
    const nx = cam.next();
    if (!nx) { this.status = 'done'; this.why = 'no story mission open'; return false; }
    if (this.opts.until && nx.id === this.opts.until) { this.status = 'reached'; this.why = 'reached ' + nx.id; return false; }
    if (this.opts.count != null && (this.played || []).length >= this.opts.count) { this.status = 'reached'; this.why = `played ${this.opts.count}`; return false; }
    const def = cam.defs.get(nx.id); if (!def) { cam.load(nx.id); this.why = 'loading ' + nx.id; return false; }
    g.def = def; this.played = (this.played || []); this.played.push(nx.id); this.oldResult = g.runner.lastResult; this.picked = nx.id;
    Object.assign(this, { started: false, startT: 0, fails: [], status: 'starting', startMode: null, progressT: this.simT, sig: '' });
    return true;
  }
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
    // the campaign: a mission is picked by campaignNext only (never the page's first mission by itself)
    if (this.opts.campaign && this.status === 'starting' && !this.picked) this.status = 'between';
    if (this.opts.campaign && !this.paused && (this.status === 'passed' || this.status === 'between')) { this.status = 'between'; this.campaignNext(); }
    if (this.paused || ['passed', 'failed', 'softlock', 'between', 'ending', 'done', 'reached'].includes(this.status)) { this.g.step(this.paused ? 0 : dt); return; }
    const t0 = performance.now(); let sim = 0;
    // (the next piece of the map is still coming: his clock is the page's clock till it is in, a minute at most, as on a phone.  At the test's own
    // speed he was past the palace before its walls had come)
    const sys = this.g.sys, late = sys.lateTile && sys.lateTile(this.g.f0ToKm(this.g.heroF0())); if (!late) this.lateAt = 0; else if (!this.lateAt) this.lateAt = t0;
    const real = late && t0 - this.lateAt < 60000; this.owe = real ? Math.min(0.5, (this.owe || 0) + (t0 - (this.lastFrame || t0)) / 1000) : 0; this.lastFrame = t0;
    while ((!real || this.owe >= this.opts.step) && sim < this.opts.simPerFrame && performance.now() - t0 < this.opts.realMsPerFrame) {
      const st = this.opts.step;
      try { this.decide(st); } catch (e) { this.why = 'autopilot error: ' + (e && e.message); this.g.hub.log(this.why); }
      if (this.paused) break;
      this.g.step(st); sim += st; this.simT += st; if (real) this.owe -= st;
      this.watch();
      if (this.status !== 'running' && this.status !== 'starting') break;
    }
  }
  // progress watch: the stage and the done objectives change, else after stuckSimS of game time it is a softlock
  watch() {
    const r = this.g.runner; const c = r.ctx;
    if (r.lastResult && r.lastResult.passed && r.lastResult !== this.oldResult && (this.status === 'running' || this.status === 'starting')) { this.status = 'passed'; this.renderLeft = 3; return; }
    if (c && this.stageAt?.[c.stageId] == null) (this.stageAt = this.stageAt || {})[c.stageId] = Math.round(this.simT);       // when each stage began (game s)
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
    if (d.current && !d.waitingChoice) {
      if (!this.opts.honest) { this.why = 'skipping ' + d.current; if (this.ready('skip', 0.3)) g.bus.emit('SkipConversation', {}); return; }
      const conv = d.cur && d.cur.conv;
      if (!conv || conv.kind === 'cutscene') { this.why = 'watching ' + d.current; return; }
      // talk that waits for the player to come near its speaker: walk up to him
      const busy = r.tracker.active.some((x) => x.state === 'active' && (x.def.type === 'race' || (this.opts.honest && x.def.type === 'follow')));      // nobody turns back in a race, or from the one he follows, to hear a line
      const sp = d.paused && !busy && this.speaker(); const n = sp && g.npcByMission(sp);
      if (n) { this.travel(n.pos, this.opts.honest && n.task === 'flee' ? SPRINT : SPEED.run, dt, 2.5, 'to ' + sp); return; }
    }
    const sys = g.sys;
    if (sys.mg && !sys.mgHidden) { this.playMinigame(); return; }
    if (sys.board) { this.playBoard(); }
    if (r.phase !== 'running') { this.why = 'stage actions running (' + r.phase + ')'; return; }
    const act = r.tracker.active.filter((o) => o.state === 'active');
    const way = this.opts.way && act.filter((o) => o.def.params && o.def.params.way === this.opts.way), req = way && way.length ? way : act.filter((o) => !o.def.optional);          // (opts.way: the other one of two ways)
    // opts.optional: like a curious player he first fetches what is only offered (90 s at most each), so that it is seen to be possible
    // (an offered one that ends the hold he stands in, "Light the fallen torches again", he does without being told, once nobody fights him)
    const ends = (x) => act.some((o) => !o.def.optional && o.def.params && o.def.params.until_objective === x.def.id) && !this.g.sys.foes().length;
    const offered = act.find((x) => x.def.optional && x.def.type === 'collect' && (this.opts.optional || ends(x)) && (x.apTried = (x.apTried || 0) + dt) < 90);
    let o = offered || req[0] || null;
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
    // (a man held in a choke: the player's own step counts it down, hero.move; the robot walks without it, so he held him for ever and could lift nobody after)
    { const A = g.c.heroControls && g.c.heroControls.acts; if (A && A.busy && A.busy.kind === 'takedown') { g.state.speed = 0; A.hold(dt); this.why = `${o.def.id}: holds him till he sleeps`; return; } }
    // opts.leave: objective types the test plays itself by touch (test_realplay.mjs: a fight, a drive)
    if (this.opts.leave && this.opts.leave.includes(o.def.type)) { this.why = `${o.def.id}: left to the test (${o.def.type})`; return; }
    const D = g.sys.dangers, late = this.opts.honest ? 0.7 : 0, side = this.opts.honest && D.dodge(g.heroF0(), late); if (side) { this.travel(side, SPEED.run, dt, 0.3, 'out of the red ring'); return; }
    const work = g.sys.rings.goal() || g.sys.crowdPress.goal(g.heroF0()); if (work && late && !this.seen(work.key, late, dt)) { g.state.speed = 0; this.why = `${o.def.id}: has not seen the new ring yet`; return; }
    if (work) { this.travel(work, SPEED.run, dt, 0.5, `${o.def.id}: to the ring`); if (flat(work).distanceTo(flat(g.heroF0())) < 0.7) g.state.speed = 0; return; }
    const hide = D.hide(g.heroF0(), this.posOf(this.placeOf(o)), late); if (hide) { this.travel(hide, SPEED.run, dt, 0.5, `${o.def.id}: he comes, out of his sight`); if (flat(hide).distanceTo(flat(g.heroF0())) < 0.6) g.state.speed = 0; return; }
    const fn = this['do_' + o.def.type];
    if (!fn) { this.why = `no autopilot for objective type ${o.def.type}`; this.note('unsupported:' + o.def.type, this.why); return; }
    fn.call(this, o, dt);
  }
  // the honest robot turns to a new ring (or a new man who presses) 0.7 s after it is there, and every fourth time
  // 2.2 s after it: a player who looked elsewhere
  seen(key, late, dt) {
    const S = this.look || (this.look = { key: null, t: 0, n: 0 }); if (S.key !== key) { S.key = key; S.t = 0; S.n++; }
    S.t += dt; return S.t >= (S.n % 4 ? late : late + 1.5);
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
    // opts.pauseAt: stop at this conversation's answers for a picture (the test calls pause(false) to go on)
    // ('*': at every conversation's answers, once each; test_realplay.mjs taps the answer as a player would)
    if (this.opts.pauseAt && (this.opts.pauseAt === '*' || g.choice.conversation === this.opts.pauseAt) && !this.shotsTaken.has('at:' + g.choice.conversation)) {
      this.shotsTaken.add('at:' + g.choice.conversation); this.shot = 'choice'; this.paused = true; this.renderLeft = Math.max(this.renderLeft, 3); return;
    }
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
    if (!this.ready('choice', this.opts.honest ? 3 : 0.3)) return;
    const want = this.opts.plan && this.opts.plan[g.choice.conversation];
    let pick = (want && list.find((c) => c.id === want)) || list[this.opts.choice % list.length];
    if (want && pick.id !== want) {
      // the planned answer needs something (a Dharma band, an earlier choice): take it if it can be given, else note it
      const c = g.runner.ctx; const conv = c && c.conversation(g.choice.conversation); const x = conv && (conv.choices || []).find((y) => y.id === want);
      if (x && (!x.requires || c.eval(x.requires))) pick = x; else this.note('plan:' + g.choice.conversation, `planned ${want} not open; took ${pick.id}`);
    }
    this.choices.push(`${g.choice.conversation}: ${pick.id}`);
    g.choose(pick.id);
  }
  playMinigame() {
    const mg = this.g.sys.mg;
    if (mg.kind === 'recite') { if (this.ready('recite', 0.3)) this.g.sys.answer(mg.words[mg.round]); return; }
    const lose = this.opts.lose; if (this.g.sys.small) this.g.sys.small.bot(Array.isArray(lose) ? lose.includes(this.g.sys.mg.objectiveId) : !!lose);        // each small game plays itself (smallgames/*.js bot)
  }
  playBoard() {
    const sys = this.g.sys; const b = sys.board; if (!this.ready('board', 0.3)) return;
    if (b.kind === 'approaches') {
      const pick = b.list.find((a) => a.id === this.opts.approach) || b.list.find((a) => a.ok) || b.list[this.opts.choice % Math.max(1, b.list.length)];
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
  // (opts.honest: a step toward it at the hero's speed instead; true once he is there)
  jump(p) {
    const g = this.g; const q = p.clone(); g.onGround(q);
    if (this.opts.honest) { const d = flat(q).distanceTo(flat(g.heroF0())); return d > 0.35 ? this.travel(q, SPEED.run, this.opts.step, 0.3, 'on foot') : true; }          // (he stands there already: that is no jump)
    else if (!this.feet.jump(q, this.why || '')) { this.travel(q, SPEED.run, this.opts.step, 0.3, 'no way to jump; on foot'); return false; }
    this.teleports++; this.withMount();
    return true;
  }
  // the horse or the chariot under him is where he is: each frame the page puts him where it stands (player/mount.js)
  withMount() {
    const s = this.g.state, m = this.g.c.heroControls && this.g.c.heroControls.mount; const x = m && (m.riding ? m.horse : m.driving ? m.chariot : null);
    if (x) { x.pos.copy(s.pos); x.yaw = s.yaw; }
  }
  // go next to a place / person (within r metres); far: in one jump
  near(id, r, why) {
    const p = this.posOf(id); if (!p) { this.why = `${why}: no position for ${id}`; return false; }
    const hero = this.g.heroF0(); const d = flat(p).distanceTo(flat(hero));
    if (d <= r) return true;
    const dir = flat(hero).sub(flat(p)); if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0); dir.normalize();
    let q = p.clone().addScaledVector(dir, Math.max(0, r * 0.6));
    if (this.g.world.heightAt(this.g.sceneOf(q), false) !== null) q = this.g.free(q, r + 1.5, 0.3);
    this.jump(q); this.look(p);
    return false;
  }
  // (with the reins in his hands he turns his head, not the team: a standing team that swung round by 40 degrees in a step, as no player
  // can turn it, had its corner in the man who lay beside it)
  driving() { const m = this.g.c.heroControls && this.g.c.heroControls.mount; return m && m.driving && m.chariot ? m : null; }
  face(p) { const g = this.g; const h = g.heroF0(), a = Math.atan2(p.x - h.x, p.z - h.z); g.state.camYaw = a; if (!this.driving()) g.state.yaw = a; }
  // the same on the way there: one who drives or rides himself turns his team himself (faced to the place at every look, it stood at a
  // corner for 200 seconds and never got round)
  look(p) { if (!(this.opts.honest && this.feet.seat)) this.face(p); }
  // travel toward p at a speed (m/s); roads over LONG_M are skipped to their last 200 m (recorded)
  travel(p, speed, dt, stop = 0, why = '') {
    const g = this.g; const hero = g.heroF0();
    const to = flat(p).sub(flat(hero)); const len = to.length();
    if (len <= stop) return true;
    if (g.speedCap) speed = Math.min(speed, g.speedCap(SPEED));
    const B = g.sys.boat; if (B.waits) { this.why = `${why}: into the boat`; g.state.speed = 0; return false; }
    if (B.aboard) { const by = B.steer(hero, p); if (by) to.copy(flat(by).sub(flat(hero))); }
    if (len > LONG_M && !this.opts.honest) {
      const m = this.feet.skip(p, Math.min(200, len - stop));
      if (m > 0) { this.skippedKm += m / 1000; this.teleports++; this.note('journey', 'roads over 1.5 km are skipped to their last 200 m (as the engine\'s skip journey)'); return false; }
    }
    if (!g.sys.vehicle) { const deep = 0.65 - g.state.pos.y; speed = deep > 1.15 ? Math.min(speed, SWIM) : deep > 0.45 ? speed * 0.6 : speed; }      // he swims, he wades (player/moves.js)
    const under = g.sys.lac && g.sys.lac.way(p); if (under) {          // (in the miner's tunnel: straight on in the passage, house_of_lac.js)
      to.copy(flat(under).sub(flat(hero))); const m = to.length(), s = Math.min(m, speed * dt); if (m > 1e-4) to.normalize(); g.state.pos.copy(g.sceneOf(g.onGround(hero.clone().addScaledVector(to, s)))); g.state.speed = speed; g.state.yaw = g.state.camYaw = Math.atan2(to.x, to.z); this.why = `${why} ${Math.round(len)} m to go (in the tunnel)`; return false;
    }
    if (B.aboard) {          // (in a boat he rows: boat.js)
      to.normalize(); const step = Math.min(len - stop, speed * dt);
      // the bank lies before the bow: he rows along it, on the side he took first, until the straight way is water again
      if (!B.wet(hero.clone().addScaledVector(to, 5))) {
        const first = this.bank || 1, turn = (a) => to.clone().applyAxisAngle(V(0, 1, 0), a);
        for (const a of [0.35, 0.7, 1.05, 1.4, 1.75, 2.1, 2.45].flatMap((x) => [x * first, -x * first])) if (B.wet(hero.clone().addScaledVector(turn(a), 5))) { this.bank = Math.sign(a); to.copy(turn(a)); break; }
      } else if (this.bank && B.wet(hero.clone().addScaledVector(to, 14))) this.bank = 0;
      const q = hero.clone().addScaledVector(to, step); if (!B.wet(q)) q.copy(hero); q.y = hero.y;
      g.state.pos.copy(g.sceneOf(q)); g.state.speed = speed; g.state.yaw = g.state.camYaw = Math.atan2(to.x, to.z); this.withMount();
    } else {
      // on wheels he turns round and round before a stair: near the place he gets off, as a player does (the carpets of ch10)
      const F = this.feet, m = F.seat && F.ctl.mount, rides = ['drive_chariot', 'race'].includes((g.runner && g.runner.tracker.active.find((x) => x.state === 'active') || { def: {} }).def.type);
      if (m && m.driving && !rides && !g.sys.vehicle && len < 10 && STEP_DOWN.test((g.runner.tracker.active.find((x) => x.state === 'active') || { def: {} }).def.type)) { m.leaveChariot(); F.way = F.ring = F.stuck = null; this.note('on-foot', 'stepped down beside the one he came to'); }          // (nobody turns a team round and round before the man he will speak to)
      else if (m && m.driving && !rides && len < 120 && ((F.ring && F.ring.k > 1) || (F.stuck && F.stuck.k > 2))) { m.leaveChariot(); F.way = F.ring = F.stuck = null; this.note('on-foot', 'got off the chariot where it could go no farther'); }
      F.go(p, speed, dt, stop);
    }
    this.why = `${why} ${Math.round(len)} m to go`;
    return false;
  }
  speedFor(o) {
    if (P(o.def, 'cart') === true) return OX;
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
    const r = Math.min(o.radius(5), String(id).startsWith('loc_') && this.g.wadeRing ? this.g.wadeRing(this.g.f0ToKm(p), o.radius(5)) : 1e9) * 0.5;          // (out of the water first: game.js wadeRing)
    if (this.watched(p)) { this.sneakTo(p, o.radius(5), dt, o.def.id); return; }      // someone must not see the player now
    if (!this.opts.honest && flat(p).distanceTo(flat(this.g.heroF0())) > 60) {      // to the place in one jump
      // on wheels to the last metres before it, and those he drives (put down beside the man he goes to, the team stood in a post at the palace)
      const m = this.driving(); if (m && this.feet.skip(p, 45) > 0) { this.teleports++; this.why = `${o.def.id}: the last metres with the team`; return; }
      this.near(id, r, o.def.id); return;
    }
    this.travel(p, this.speedFor(o), dt, r, o.def.id);
  }
  // a stealth objective runs and someone looks out near here or near p
  watched(p) { return !this.blown() && (this.lookers(this.g.heroF0()).length > 0 || (p && this.lookers(p).length > 0)); }
  // every stealth rule running has already seen the player and set its seen flag (a flag is set once: nothing more to
  // lose by being seen again; a counter of sightings, count_spotted_in, still counts, so then the bot keeps hiding)
  blown() {
    const r = this.g.runner; if (!r.ctx) return false;
    const rules = r.tracker.active.filter((o) => o.state === 'active' && o.unseen).map((o) => o.unseen);
    return rules.length > 0 && rules.every((u) => u.seen && u.seenFlag && P(u.o.def, 'count_spotted_in') == null);
  }
  // reach_unseen: walks there (no jump into anyone's view). The bot plays the detect meter as a player does
  // (game.updateStealth: a watcher sees in a 60 degree cone up to 45 m with line of sight, an idle one turns to anyone
  // within 7 m; his meter fills in detect_meter_s, at half speed beyond 15 m, and empties at 0.35 a second):
  //  - in someone's view: run to the nearest spot nobody sees (behind cover, out of the cone, out of the 30 m a guarded
  //    place is watched from);
  //  - out of view: when the way to the goal (and, for a goal in view, on to cover again) can be run before any meter
  //    would fill, run it; else creep at 0.6 of a run from hidden spot to hidden spot round the cones, and wait in cover
  //    while the meters empty or a guard looks away.
  // Far away it jumps to a hidden spot 50 m out.
  do_reach_unseen(o, dt) {
    const id = this.placeOf(o); const p = this.posOf(id);
    if (!p) { this.why = `${o.def.id}: no position for ${id}`; return; }
    if (this.blown()) { this.travel(p, SPEED.run, dt, o.radius(3) * 0.8, `${o.def.id}: seen already (${o.unseen.seenFlag}), going on`); return; }
    // (he set out in the last seconds of the man's way out, turned back, and was met in the open: he waits for the next time when this one is too short)
    const R = this.opts.honest && this.g.sys.dangers.rounds.get(o.def.id); if (R && R.state === 'away') { const h = this.g.heroF0(), d = flat(h).distanceTo(flat(R.post)), m = Math.min(R.sight, 30) + 5; if (d > m - 1 && d < m + 12 && flat(p).distanceTo(flat(h)) / this.speedFor(o) > R.gone - R.t) { this.g.state.speed = 0; this.why = `${o.def.id}: he is back soon, waiting for the next time`; return; } }
    if (this.opts.honest && this.g.sys.dangers.rounds.has(o.def.id)) { this.travel(p, this.speedFor(o), dt, o.radius(3) * 0.6, `${o.def.id}: he is away, now`); return; }      // somebody who comes and goes: hide() tells when to wait
    if (this.opts.honest && P(o.def, 'lure') === true && this.byStone(o, p, dt)) return;
    this.sneakTo(p, o.radius(3), dt, o.def.id, true);
  }
  // a goal with stones (params.lure, mission_fights.js): from where nobody sees him he throws one to the side, over the wall if one stands there, and runs the
  // whole way in as soon as no meter would fill on it.  Where he stands seen, sneakTo leads him out of sight first
  byStone(o, p, dt) {
    const g = this.g, F = g.sys.fights, W = g.sys.ways, hero = g.heroF0(), S = this.stone && this.stone.id === o.def.id ? this.stone : (this.stone = { id: o.def.id, t: -99, go: -1, n: 0 }); if (!F || !W || !W.on || flat(p).distanceTo(flat(hero)) > 60) return false;
    const go = () => { this.travel(p, SPEED.run, dt, o.radius(3) * 0.6, `${o.def.id}: he looks for the stone, now`); this.sneak = null; return true; };
    if (this.simT < S.go) return go(); if (this.exposure(hero) > 0) return false; if (S.next > this.simT) { g.state.speed = 0; this.why = `${o.def.id}: waiting behind the wall till he goes`; return true; }
    S.next = this.simT + 0.5; const way = W.whole(W.km(hero), W.km(p), false); if (!way) return false; const pts = [hero, ...way.map((q) => g.onGround(g.kmToF0(q)))], len = pts.reduce((n, q, i) => n + (i ? flat(q).distanceTo(flat(pts[i - 1])) : 0), 0);
    const most = () => { let m = 0; for (const [w, f] of this.pathFill(pts, SPEED.run)) m = Math.max(m, (w.meter || 0) + f); return m; };
    if (most() < 0.85) { S.go = this.simT + len / SPEED.run + 0.6; return go(); }
    if (this.simT - S.t < 9) { g.state.speed = 0; this.why = `${o.def.id}: waiting behind the wall till he goes`; return true; }
    let best = null; const L = F.guards(); for (let k = 0; k < 16; k++) for (const r of [6, 11, 16]) { const a = (k * Math.PI) / 8, q = g.onGround(p.clone().add(V(Math.sin(a) * r, 0, Math.cos(a) * r))); if (flat(q).distanceTo(flat(hero)) > 24 || W.inWater(q)) continue;
      const w = L.filter((x) => flat(x.pos).distanceTo(flat(q)) < 19).sort((x, y) => flat(x.pos).distanceTo(flat(q)) - flat(y.pos).distanceTo(flat(q)))[0]; if (!w || w.lure || !this.way1(w, q)) continue; const was = [w.pos.clone(), w.yaw]; w.yaw = Math.atan2(q.x - w.pos.x, q.z - w.pos.z); w.pos.copy(q); const m = most(); w.pos.copy(was[0]); w.yaw = was[1]; if (!best || m < best.m) best = { q, m }; }
    S.t = this.simT; if (best) { S.n++; F.noise(best.q); this.note('stone', `${o.def.id}: a stone thrown to the side`); } g.state.speed = 0; return !!best || S.n > 0;
  }
  way1(w, q) { return this.g.sys.ways.clear(w.pos, q, 0.3, true); }
  // is a stealth session watching a hero standing at p (a session with a place: only within 30 m of it)
  sessionOn(s, p) {
    if (!s.place) return true;
    const c = this.g.runner.ctx; const q = c && c.positionOf(s.place);
    return q ? flatM(this.g.f0ToKm(p), q) < 30 : true;
  }
  // the watchers that would look at a hero standing at p
  lookers(at) {
    const out = [];
    for (const [w, list] of this.g.stealthWatchers()) {
      if (w.gone || w.dead || w.down) continue;
      if (list.some((s) => this.sessionOn(s, at))) out.push(w);
    }
    return out;
  }
  // how fast watcher w's meter would fill (per second) with the hero standing at p: 0 = he does not see p. turn: he
  // does not see p now, but an idle watcher turns to anyone within 7 m (game.updateNpcs), and then would
  rateAt(w, p, out = null) {
    const g = this.g; const on = (g.stealthWatchers().get(w) || []).filter((s) => this.sessionOn(s, p));
    if (!on.length || w.gone || w.dead || w.down) return 0;
    const detectS = Math.min(...on.map((s) => s.detectS || 1.5));
    const dist = g.watcherSees(w, p);
    if (dist !== null) return (dist < 15 ? 1 : 0.5) / detectS;
    const idle = !(w.speed > 0.05) && !w.faceTarget;
    if (idle && flat(w.pos).distanceTo(flat(p)) < 7.5 && g.lineOfSight(g.headOf(w), g.sceneOf(p).add(V(0, 1.2, 0)))) { if (out) out.turn = true; return 1 / detectS; }
    return 0;
  }
  // how much a hero standing at p would be seen: 0 = by nobody
  exposure(p) { let e = 0; for (const w of this.lookers(p)) e += this.rateAt(w, p); return e; }
  // what each watcher's meter would gain on a run along the points pts at speed (m/s). A watcher who first has to turn
  // round (the hero comes within 7 m behind him) takes TURN_S to face him (he turns at 4 a second, game.updateNpcs)
  pathFill(pts, speed) {
    const TURN_S = 0.25;
    const fill = new Map(); const turning = new Map(); let T = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i]; const len = flat(a).distanceTo(flat(b)); const n = Math.max(1, Math.ceil(len / 0.5));
      for (let k = 1; k <= n; k++) {
        const p = a.clone().lerp(b, k / n); const dt = (len / n) / speed; T += dt;
        for (const w of this.lookers(p)) {
          // a guard who looks round (game.postGuards) may have turned by then: he is planned with where he will look
          const yaw = w.yaw; if (w.scan && T >= w.scan.left) w.yaw = this.g.scanYaw(w, w.scan.k + 1 + Math.floor((T - w.scan.left) / w.scan.every));
          const why = {}; const r = this.rateAt(w, p, why); w.yaw = yaw; if (r <= 0) continue;
          if (why.turn && !fill.has(w)) { const t = (turning.get(w) || 0) + dt; turning.set(w, t); if (t < TURN_S) continue; }
          fill.set(w, (fill.get(w) || 0) + r * dt);
        }
      }
    }
    return fill;
  }
  // the nearest spot around p that nobody sees (null when there is none within 16 m)
  coverNear(p) {
    const g = this.g;
    for (let rad = 1.5; rad <= 16; rad += 1.5) {
      let best = null;
      for (let k = 0; k < 24; k++) {
        const q = g.onGround(p.clone().add(V(Math.sin(k * Math.PI / 12) * rad, 0, Math.cos(k * Math.PI / 12) * rad)));
        if (this.exposure(q) > 0 || !g.sys.ways.clear(p, q, 0.3, true)) continue;
        const e = this.exposure(p.clone().lerp(q, 0.5));
        if (!best || e < best.e) best = { q, e };
      }
      if (best) return best.q;
    }
    return null;
  }
  // metres of the way on foot from a to b (frame 0), 0 when none is known; asked once for each 8 m of ground
  wayM(a, b) {
    const W = this.g.sys.ways, M = this.wayMs || (this.wayMs = new Map()), k = [a.x, a.z, b.x, b.z].map((q) => Math.round(q / 8)).join(); if (!W || !W.on) return 0;
    if (!M.has(k)) { const p = W.whole(W.km(a), W.km(b), false); let m = 0, q = W.km(a); for (const x of p || []) { m += Math.hypot(x.x - q.x, x.y - q.y) * 1000; q = x; } M.set(k, m); if (M.size > 400) M.delete(M.keys().next().value); } return M.get(k);
  }
  // goal: frame-0 point; R: the objective's radius (the bot stops at 0.6 R); ends: reaching the goal ends the
  // stealth (reach_unseen), so the run need not go on to cover
  sneakTo(goal, R, dt, why, ends = false) {
    const g = this.g; const hero = g.heroF0(); const d = flat(goal).distanceTo(flat(hero)); const r = R * 0.6;
    if (d <= r) return true;
    // far (or near as the crow flies with a wall between, the way round it long: he ran to the wall and back for ever): one
    // jump to a spot about 50 m out that nobody sees (as the engine's journey skip), on the side the watchers turn their backs to
    if (d > 60 || this.wayM(hero, goal) > 110) {
      const ws = this.lookers(goal);
      const back = V(0, 0, 0); for (const w of ws) back.add(V(-Math.sin(w.yaw), 0, -Math.cos(w.yaw)));
      const toHero = flat(hero).sub(flat(goal)).normalize();
      const base = back.lengthSq() > 1e-6 ? back.normalize() : toHero;
      for (let k = 0; k < 16; k++) {
        const a = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8);
        const dir = base.clone().applyAxisAngle(V(0, 1, 0), a);
        const q = g.onGround(goal.clone().addScaledVector(dir, 50));
        if (this.exposure(q) === 0 && this.feet.reach(q).pts && this.wayM(q, goal) < 100) { this.jump(q); this.look(goal); this.why = `${why}: to a hidden spot 50 m out`; return false; }
      }
      if (this.opts.honest) { this.travel(goal, SPEED.run, dt, r, `${why}: on the way, still far`); return false; }
      this.jump(g.onGround(goal.clone().addScaledVector(toHero, 50))); this.why = `${why}: to 50 m out (no hidden spot)`; return false;
    }
    // on wheels nobody creeps from cover to cover (a cart cannot step aside: it turned in a tight corner 8 m from the door until
    // the time was over): he drives in by the way, and is seen or not
    if (g.sys.vehicle) { this.sneak = null; this.travel(goal, SPEED.run, dt, r, `${why}: driving in`); return false; }
    const here = this.exposure(hero);
    // a bolt: after waiting in cover a long while with every meter empty (someone who walks with the player, a guard
    // who never looks away), the player makes a run for it; the meters decide
    if (this.bolt && this.simT < this.bolt.until && flat(this.bolt.goal).distanceTo(flat(goal)) < 1) {
      this.travel(goal, SPEED.run, dt, ends ? R * 0.9 : r, `${why}: a run for it`); this.why = `${why}: nobody looks away; a run for it, ${Math.round(d)} m to go`; return false;
    }
    // a run: to a spot where the objective is met (reach_unseen: any point on its radius; else the goal itself, and on
    // to cover when the goal is in view) if no meter would fill on the way
    const worst = (pts) => { let m = 0; for (const [w, f] of this.pathFill(pts, SPEED.run)) m = Math.max(m, (w.meter || 0) + f); return m; };
    const runs = [];
    if (ends) {
      const out = d > 1e-3 ? flat(hero).sub(flat(goal)).normalize() : V(1, 0, 0);
      for (let k = 0; k < 24; k++) runs.push(g.onGround(goal.clone().addScaledVector(out.clone().applyAxisAngle(V(0, 1, 0), k * Math.PI / 12), R * 0.95)));
    } else runs.push(hero.clone().lerp(goal, Math.max(0, (d - r * 0.8) / d)));
    let run = null;
    for (const s of runs) {
      if (flat(s).distanceTo(flat(hero)) > 14 || !g.sys.ways.clear(hero, s, 0.3, true)) continue;
      const pts = [hero, s];
      if (!ends && this.exposure(s) > 0) { const c = this.coverNear(s); if (!c) continue; pts.push(c); }
      const m = worst(pts);
      if (m < 0.92 && (!run || m + flat(s).distanceTo(flat(hero)) / 100 < run.m)) run = { s, m: m + flat(s).distanceTo(flat(hero)) / 100 };
    }
    if (run) {
      const to = ends ? run.s : goal;
      this.travel(to, SPEED.run, dt, ends ? 0 : r, `${why}: a quick run while nobody can see`); this.sneak = null;
      this.why = `${why}: a quick run unseen, ${Math.round(d)} m to go`; return false;
    }
    // in view: run for the nearest cover
    if (here > 0) {
      const c = this.coverNear(hero);
      if (c) { this.travel(c, SPEED.run, dt, 0.2, `${why}: out of sight`); this.sneak = null; this.why = `${why}: seen, running out of sight`; return false; }
    }
    // where to go first, near a place a watcher keeps: a hidden spot 6 m out from the radius whose run in fills the
    // meters least (from behind him, out of his turn ring as far as can be), else the place itself
    let tgt = goal;
    if (this.lookers(goal).length && d - R >= 5.5) {
      if (!this.staging || this.simT - this.staging.t > 1 || flat(this.staging.goal).distanceTo(flat(goal)) > 1) {
        let best = null;
        for (let k = 0; k < 24; k++) {
          const dir = V(Math.sin(k * Math.PI / 12), 0, Math.cos(k * Math.PI / 12));
          const s = g.onGround(goal.clone().addScaledVector(dir, R * 0.95)); const q = g.onGround(goal.clone().addScaledVector(dir, R * 0.95 + 6));
          if (this.exposure(q) > 0) continue;
          let m = 0; for (const [, f] of this.pathFill([q, s], SPEED.run)) m = Math.max(m, f);
          const cost = m + flat(q).distanceTo(flat(hero)) / 200;
          if (!best || cost < best.cost) best = { q, cost };
        }
        this.staging = { t: this.simT, goal: goal.clone(), q: best && best.q };
      }
      if (this.staging.q) tgt = this.staging.q;
    }
    // a step: of 24 ways (and standing still), the one nobody sees that gets closest; if every way is seen and here is
    // not, wait (the meters empty, a guard looks away); if here is seen too, the way that is seen least, at a run
    if (!this.sneak || this.simT - this.sneak.t > 0.3 || here > 0) {
      const step = SPEED.run * 0.6, on = this.feet.lead(tgt);          // (toward the next corner round what stands between, never into a wall)
      let best = null;
      for (let k = 0; k <= 24; k++) {
        const dir = k < 24 ? V(Math.sin(k * Math.PI / 12), 0, Math.cos(k * Math.PI / 12)) : V(0, 0, 0);
        const q = hero.clone().addScaledVector(dir, step);
        const q2 = hero.clone().addScaledVector(dir, step * 3); if (k < 24 && !g.sys.ways.clear(hero, q, 0.35, true)) continue;
        const e = this.exposure(q) + 0.5 * this.exposure(q2);
        const cost = e * 1000 + flat(q).distanceTo(flat(on));
        if (!best || cost < best.cost) best = { cost, dir, e };
      }
      if (best.e > 0 && here === 0) best = { dir: V(0, 0, 0), e: 0 };
      this.sneak = { t: this.simT, dir: best.dir, fast: here > 0 };
    }
    const dir = this.sneak.dir;
    const calm = this.lookers(hero).concat(this.lookers(goal)).every((w) => !(w.meter > 0.05));
    if (dir.lengthSq() < 1e-6 || (this.exposure(hero.clone().addScaledVector(dir, SPEED.run * 0.6 * dt)) > 0 && here === 0)) {
      this.waitT = (this.waitT || 0) + (calm ? dt : 0);
      if (this.waitT > 8) { this.waitT = 0; this.bolt = { until: this.simT + 6, goal: goal.clone() }; this.note('stealth-bolt', 'reach unseen: no way round the watchers opened in 8 s of empty meters; the autopilot ran for it'); }
    } else this.waitT = 0;
    if (dir.lengthSq() < 1e-6) { this.why = `${why}: waiting in cover till nobody looks (${Math.round(d)} m to go)`; this.g.state.speed = 0; return false; }
    const speed = this.sneak.fast ? SPEED.run : SPEED.run * 0.6;
    const next = hero.clone().addScaledVector(dir, Math.min(speed * dt, flat(tgt).distanceTo(flat(hero)) || 0.01));
    if (this.exposure(next) > 0 && here === 0) { this.sneak = null; this.why = `${why}: waiting in cover till nobody looks`; this.g.state.speed = 0; return false; }
    this.travel(next, speed, dt, 0, `${why}: creeping unseen`);
    this.why = `${why}: creeping unseen, ${Math.round(d)} m to go`;
    return false;
  }
  do_deliver(o, dt) {
    const d = o.def; const g = this.g; const item = d.target && d.target.startsWith('item_') ? d.target : null;
    if (item && g.hub.inventory.count(item) < o.count()) {
      const pk = g.sys.pickups.find((p) => !p.taken && p.itemId === item);
      if (pk) { this.jump(pk.pos); this.why = `${d.id}: picking up ${item}`; return; }
      const coll = g.runner.tracker.active.find((x) => x.state === 'active' && x.def.type === 'collect' && x.def.target === item);
      if (coll) { this.do_collect(coll, dt); return; }
      this.why = `${d.id}: ${item} is not in hand and nothing in the mission gives it`; return;
    }
    // (who is to be carried is lifted first: bearing.js)
    // (this.lifts: how long from 4 m away until he has him on his shoulder; more than 5 s is a fault: test_review1.mjs, test_side_late.mjs)
    const L = this.lifts = this.lifts || {}, b0 = o.body && o.body(); if (b0) { const x = g.npcs.get(b0.who) || g.props.get(b0.who); if (!L[d.id] && x && flat(x.pos).distanceTo(flat(g.heroF0())) < 4) L[d.id] = { from: this.simT }; if (L[d.id] && L[d.id].s === undefined && b0.on) L[d.id].s = +(this.simT - L[d.id].from).toFixed(1); }
    const b = o.body && o.body(), n = b && !b.on && (g.npcs.get(b.who) || g.props.get(b.who)); if (n) { const m = g.c.heroControls && g.c.heroControls.mount; if (m && (m.riding || m.driving) && flat(n.pos).distanceTo(flat(g.heroF0())) < 3) { this.note('on-foot', 'got off beside the one he is to carry'); if (m.riding) m.dismount(); else m.leaveChariot(); }          // (as a player does: from the saddle nobody is lifted)
      this.travel(n.pos, SPEED.run, dt, 1.2, d.id); const B = g.c.heroControls && g.c.heroControls.bear; if (B && B.on) { B.on.t += dt; this.why = `${d.id}: lifting him`; return; }          /* (the quick clock of the tests steps the game and not the hero's picture: he stood there with her for 30 s) */ this.why = `${d.id}: to him who is to be carried, ${flat(n.pos).distanceTo(flat(g.heroF0())).toFixed(1)} m${B && B.why() ? ', cannot lift: ' + B.why() : ''}`; return; }
    this.do_go_to(o, dt);
  }
  do_talk_to(o) {
    const d = o.def; const g = this.g;
    // (of several the nearest was asked again and again, also when he had been told: he goes to whom the player's mark is at, and where the mark
    // stays at the place, to one who has not been told)
    const mark = o.whom && g.npcs.get(o.whom()), one = !(o.count && o.count() > 1) && g.npcByMission(d.target);
    const n = (mark && !mark.gone ? mark : null) || one || [...g.npcs.values()].filter((x) => !x.gone && !(o.had && o.had(x.id)) && (x.group === d.target || g.runner.ctx.matches(d.target, x.id, x.npcId, null)))
      .sort((a, b) => (a.apTalked || 0) - (b.apTalked || 0) || flat(a.pos).distanceTo(flat(g.heroF0())) - flat(b.pos).distanceTo(flat(g.heroF0())))[0] || g.npcByMission(d.target);       // a group: each one in turn, the nearest first (there the mark is)
    if (!n) { this.why = `${d.id}: nobody to talk to for ${d.target}`; return; }
    this.talkTo(n, d.id);
  }
  // is the button for this talk on the phone's screen now, and nothing over it?  '' yes; else what is there instead.  The page
  // draws only a few of the robot's frames, so its buttons are laid out anew here, as the next frame would do it (ui/controls.js)
  noButton() {
    const g = this.g, h = g.c.heroControls, ui = h && h.ui; if (!ui || !ui.btn || !ui.isTouch) return 'not looked at: no touch screen';
    const act = h.contextNow(); g.updatePrompt(); ui.lastKey = ''; ui.layout(act, null); const does = (ui.meaning || {}).context;          // ('gprompt': the mission's own prompt)
    if (does !== 'gprompt' && !(does === 'context' && act === 'mission')) return `the button is for: ${does ? act : 'nothing'}`;
    const b = ui.btn.context, r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (!b.classList.contains('on') || !r.width) return 'the button is off';
    if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) return `the button is off the screen (${Math.round(x)}/${Math.round(y)})`;
    const e = document.elementFromPoint(x, y); return e && b.contains(e) ? '' : `the button is covered by ${e ? e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.split(' ').join('.') : '') : 'nothing drawn'}`;
  }
  talkTo(n, why) {
    const g = this.g; const h = g.heroF0();
    // (from the saddle as a player does it: the game offers the talk up to four metres off.  Not offered for 15 s: he gets off)
    const m = g.c.heroControls && g.c.heroControls.mount, up = g.seated() && m, said = up && flat(n.pos).distanceTo(flat(h)) <= g.talkReach() - 0.2 && g.nearestTalkable() === n;
    if (up && !said) { if (this.upFor !== n) { this.upFor = n; this.upAt = this.simT; } else if (this.simT - this.upAt > 15 && g.onFootTo(n)) { if (m.riding) m.dismount(); else m.leaveChariot(); this.upFor = null; } } else this.upFor = null;
    if (!said && flat(n.pos).distanceTo(flat(h)) > 1.8) {
      let q = null;
      for (let k = 0; k < 12 && !q; k++) {
        const a = n.yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 6);
        const c = n.pos.clone().add(V(Math.sin(a) * 1.3, 0, Math.cos(a) * 1.3));
        const f = g.world.heightAt(g.sceneOf(c), false) !== null ? g.free(c, 0.6, 0.3) : c;
        if (flat(f).distanceTo(flat(n.pos)) < 1.9 && flat(f).distanceTo(flat(n.pos)) > 0.7) q = f;
      }
      if (!this.jump(q || n.pos.clone().add(V(1.2, 0, 0))) ) { this.why = `${why}: walking to ${n.npcId || n.id}`; return; }
    }
    this.face(n.pos);
    if (this.ready('talk:' + n.id, 1.0)) {
      n.apTalked = (n.apTalked || 0) + 1;
      const best = g.nearestTalkable();
      if (best === n && (this.opts.tap || []).includes(why)) { this.tap = why; this.why = `${why}: he stands there, a finger is to press Talk`; return; }          // (test_side_late.mjs TAP)
      if (best === n) {
        if (this.opts.honest) { const no = this.noButton(); if (no) this.note(`button not shown at ${why}`, no); }
        g.interact(); this.unheard = null;
      }
      else {          // the Talk button is not for the one he wants: a player cannot go on here
        const c = g.runner.ctx, tells = `${n.npcId || n.id}${n.down ? ' (beaten)' : n.task ? ` (${n.task})` : ''} is not offered, ${best ? `${best.npcId || best.id} is` : 'nobody is'}: ${c ? c.def.id + '/' + c.stageId : ''} ${why}`;
        if (!this.unheard || this.unheard.n !== n || this.simT - this.unheard.last > 4) this.unheard = { n, at: this.simT }; this.unheard.last = this.simT;
        if (!this.opts.honest) { g.bus.emit('TalkedTo', { entityId: n.id, npcId: n.npcId }); this.note('talk-direct', `the TalkedTo of E was sent for him: ${tells}`); }
        else if (this.simT - this.unheard.at > 20) { this.note('no-talk-button', tells); this.status = 'failed'; this.why = `no Talk button: ${tells}`; return; }
      }
    }
    this.why = `${why}: talking to ${n.npcId || n.id}`;
  }
  conversationTarget(o) {
    const d = o.def; const c = this.g.runner.ctx;
    const conv = P(d, 'conversation') ?? (c.conversation(d.target) ? d.target : null);
    if (!conv || c.finishedConversations.has(conv) || c.choices.has(conv) || c.runner.dialogue.isQueuedOrPlaying(conv)) return false;
    // (to him the player's mark is at, as in do_talk_to: beside the robber who kneels and begs lay one of the five beaten before him, nearer, and he asked that one)
    if (d.target && d.target !== conv && (d.target.startsWith('npc_') || c.findSpawned(d.target))) { const mark = o.whom && this.g.npcs.get(o.whom()), n = mark && !mark.gone ? mark : this.g.npcByMission(d.target); if (n) { this.talkTo(n, d.id); return true; } }
    if (P(d, 'at') != null) { this.near(P(d, 'at'), 2, d.id); return true; }
    return false;
  }
  do_watch_cutscene(o) { if (!this.conversationTarget(o)) this.why = `${o.def.id}: watching`; }
  do_choose(o) { if (!this.conversationTarget(o)) this.why = `${o.def.id}: waiting for the choice`; }
  do_collect(o, dt) {
    const g = this.g;
    const L = g.sys.loads; if (L.on) { const to = L.goal(); if (to) this.travel(to, SPEED.walk, dt, 1.6, `${o.def.id}: carrying it over`); return; }
    const mine = g.sys.pickups.filter((p) => !p.taken && p.objectiveId === o.def.id);
    const arrows = g.spent ? g.spent.pickups.filter((x) => !x.taken) : [];
    const list = mine.length ? mine : arrows;
    if (!list.length) { this.why = `${o.def.id}: nothing to pick up for ${o.def.target}`; return; }
    // what is picked up by hand is picked up on foot: a player steps down beside it
    const m = this.g.c.heroControls && this.g.c.heroControls.mount; if (m && (m.driving || (m.riding && P(o.def, 'carry_to'))) && !P(o.def, 'spot_by') && !g.sys.vehicle && flat(list[0].pos).distanceTo(flat(g.heroF0())) < 12) { if (m.riding) m.dismount(); else m.leaveChariot(); this.note('on-foot', 'stepped down beside what he picks up'); }
    if (this.watched(list[0].pos)) { this.sneakTo(list[0].pos, 1.2, dt, `${o.def.id}: picking up`); return; }
    this.jump(list[0].pos); this.why = `${o.def.id}: picking up (${list.length} left)`;
  }
  do_hit_targets(o) {
    const g = this.g; const a = g.arch, dig = g.sys.lac && g.sys.lac.robot(o);
    if (dig) { this.why = `${o.def.id}: at the last earth`; if (flat(dig.to).distanceTo(flat(g.heroF0())) > 0.8) { this.travel(dig.to, SPEED.run, this.opts.step, 0.4, o.def.id); return; } g.state.speed = 0; g.state.yaw = g.state.camYaw = dig.yaw; if (dig.strike && this.ready('strike', 1)) { g.c.heroControls.melee.light(); g.sys.lac.hit(); } return; }          // (house_of_lac.js)
    if (!a) { this.why = `${o.def.id}: no archery round`; return; }
    if (a.left <= 0 || a.inFlight > 0) { this.why = `${o.def.id}: arrows in flight`; return; }
    const bird = /bird/.test(a.target || '') && g.arrowTargets().find((t) => t.kind === 'bird');          // (the one arrow at the wooden bird)
    if (bird) {
      if (!this.ready('shot', this.opts.honest ? 2 : 0.6)) return;
      const c = bird.centre.clone(), h = g.sceneOf(g.heroF0()); g.state.yaw = g.state.camYaw = Math.atan2(c.x - h.x, c.z - h.z); g.aimOverride = () => c; a.draw = 1; g.shoot(); g.aimOverride = null; this.why = `${o.def.id}: shooting at the bird`; return;
    }
    const near = g.rangeAt && flat(g.rangeAt).distanceTo(flat(g.heroF0())) < 60 && !g.straw.some((s) => s.temp);
    if (near && flat(g.rangeAt).distanceTo(flat(g.heroF0())) > 3 && !this.jump(g.rangeAt.clone().addScaledVector(g.rangePerp, -1.2))) { this.why = `${o.def.id}: to the line`; return; }
    // stand-in butts: back to the line they were set up from (another objective may have moved the hero since)
    const spot = g.sys.targetSpot; if (spot && flat(spot).distanceTo(flat(g.heroF0())) > 3 && !this.jump(spot)) { this.why = `${o.def.id}: to the line`; return; }
    if (!this.ready('shot', this.opts.honest ? 2 : 0.6)) return;
    const k = (a.total - a.left) % Math.max(1, g.straw.length); const t = g.straw[k];
    if (!t) { this.why = `${o.def.id}: no targets`; return; }
    g.aimOverride = () => g.sceneOf(t.pos).add(V(0, 1.25, 0));
    g.state.yaw = g.state.camYaw = Math.atan2(t.pos.x - g.heroF0().x, t.pos.z - g.heroF0().z);
    a.draw = 1; g.shoot(); g.aimOverride = null;
    this.why = `${o.def.id}: shooting (${a.hits} hits, ${a.left} arrows left)`;
  }
  do_minigame(o, dt) {
    const g = this.g;
    const e13 = P(o.def, 'e13') && g.sys.e13.testApi(); if (e13) { this.why = `${o.def.id}: ${P(o.def, 'e13').kind}`; if (e13.next) this.travel(e13.next, e13.run ? SPEED.run : SPEED.walk, dt, e13.stop || 0.6, o.def.id); else g.state.speed = 0; return; }          // (last_missions_e13.js: from door to door, from man to man)
    if (g.arch && g.arch.objectiveId === o.def.id) { this.do_hit_targets(o); return; }
    this.toSmall(o); this.why = `${o.def.id}: waiting for the minigame ${o.def.minigame ?? P(o.def, 'kind')}`;
  }
  // a small game opens beside the wheel, the horse or the man it is about (systems.js atHand)
  toSmall(o) { const w = this.g.sys.mgWait.find((x) => x.objectiveId === o.def.id); if (w && w.at) this.near(w.at, 3, o.def.id); }
  do_recite(o) { this.toSmall(o); if (o.def.target && this.g.npcByMission(o.def.target)) this.near(o.def.target, 2.5, o.def.id); this.why = `${o.def.id}: reciting`; }
  do_wait(o, dt) {
    const d = o.def; const sys = this.g.sys;
    if (d.location && (o.work || o.post.counts) && !o.playerNear(d.location, Math.min(2.5, o.post.r || 2.5))) { this.travel(this.posOf(d.location), this.speedFor(o), dt, 1.5, `${d.id}: to the place`); return; }
    this.g.state.speed = 0;
    const hero = P(d, 'switch_to'); if (hero && this.g.hub.world.heroId !== hero) sys.switchHero(hero);
    const c = o.post.counts && o.post.centre; this.why = `${d.id}: waiting${c ? `, ${flatM(o.ctx.playerPosition(), c).toFixed(1)} m from his post, ${Math.round(o.counted)} of ${o.durationS} s counted` : ''}`;
  }
  guard(o, dt) {
    const d = o.def; const g = this.g, hot = g.sys.kampilya && g.sys.kampilya.hot; if (hot && this.opts.carts !== false) { if (flat(hot).distanceTo(flat(g.heroF0())) < 2.6) g.state.speed = 0; else this.travel(hot, SPRINT, dt, 2.2, 'to the burning cart'); this.why = `${d.id}: at the burning cart`; return; }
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
    if (this.opts.honest && foe.task === 'flee' && flat(foe.pos).distanceTo(flat(h)) > 2.2) { this.travel(foe.pos, SPRINT, this.opts.step, 1.5, 'after ' + (foe.npcId || foe.id)); return; }      // a player sprints after him till his blow reaches (from 4 m on he ran as fast as the other and stayed behind him)
    if (flat(foe.pos).distanceTo(flat(h)) > 2.0) { const dir = flat(h).sub(flat(foe.pos)); if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0); this.jump(foe.pos.clone().addScaledVector(dir.normalize(), 1.3)); }
    this.face(foe.pos);
    // to kill only when the objective needs him dead (its done_when asks npc_dead / entity_destroyed), else he goes down
    const o = g.runner.tracker.active.find((x) => x.state === 'active' && x.def.type === 'defeat' && g.sys.defeatEntities(x.def).includes(foe));
    const lethal = !!(o && /npc_dead|entity_destroyed/.test(JSON.stringify(o.def.done_when || '')));
    if (this.ready('strike', 0.5)) g.sys.strike(foe, lethal);
    this.why = `fighting ${foe.npcId || foe.localId || foe.id} (hp ${Math.round(foe.hp ?? 100)})`;
  }
  do_defeat(o, dt) {
    const g = this.g; if (P(o.def, 'on_cart')) { const T = g.sys.cartThief, d = g.runner.tracker.active.find((x) => x.def.type === 'drive_chariot'), q = T && T.swing(g.heroF0()); if (q) this.travel(q, OX, dt, 1, `${o.def.id}: left and right`); else if (d) this.do_drive_chariot(d, dt); return; }
    const left = g.sys.defeatEntities(o.def).filter((x) => !x.down && !x.dead && !x.gone);
    if (!left.length) { this.why = `${o.def.id}: no ${o.def.target} left standing to defeat`; return; }
    if (P(o.def, 'quiet') === true && left.some((x) => x.unaware)) { this.quietly(left.find((x) => x.unaware), o.def); return; }
    this.fight(left[0]);
  }
  // guards who have not seen him: he sneaks up behind one and takes him down, with the button's own rule (player/acts.js)
  quietly(x, d) {
    const g = this.g, H = g.c.heroControls, A = H && H.acts, dt = this.opts.step, h = g.heroF0(); if (!A) { this.fight(x); return; } this.why = `${d.id}: behind ${x.localId || x.id}`; if (A.busy) { g.state.speed = 0; return; } H.moves.crouch = true;
    // (he turns his head to both sides: behind him is where he never looks, not where his back is just now.  There he waits for the moment)
    const y = x.scan ? x.scan.base : x.yaw, at = g.onGround(flat(x.pos).add(V(-Math.sin(y) * 0.95, 0, -Math.cos(y) * 0.95))), m = flat(at).distanceTo(flat(h));
    if (m < 0.45) { this.face(x.pos); g.state.speed = 0; const t = A.takedownTarget(); if (t) A.startTakedown(t, false); return; }
    const u = flat(h).sub(flat(x.pos)), l = u.length() || 1, front = (u.x * Math.sin(y) + u.z * Math.cos(y)) / l, side = u.x * Math.cos(y) - u.z * Math.sin(y) >= 0 ? 1 : -1;
    const to = front > -0.6 && l > 1.6 ? g.onGround(flat(x.pos).add(V(-Math.sin(y) * 6 + Math.cos(y) * 3 * side, 0, -Math.cos(y) * 6 - Math.sin(y) * 3 * side))) : at;
    this.travel(to, 1.7, dt, 0.3, this.why);
  }
  do_escort(o, dt) {
    const d = o.def; const g = this.g;
    const tgt = g.sys.entities(d.target)[0];
    if (!tgt) { this.why = `${d.id}: nobody to escort (${d.target})`; return; }
    const goal = this.posOf(d.location);
    if (!goal) { this.why = `${d.id}: no end place`; return; }
    if (tgt.fetch) { this.travel(tgt.pos, this.speedFor(o), dt, 1.5, `${d.id}: to ${d.target}`); return; }      // he waits to be fetched
    // stay with the escorted: wait when he falls behind
    if (flat(tgt.pos).distanceTo(flat(g.heroF0())) > 8) { this.why = `${d.id}: waiting for ${d.target}`; return; }
    this.travel(goal, Math.min(this.speedFor(o), g.sys.vehicle ? SPEED.chariot : SPEED.run), dt, 0.5, d.id);
  }
  do_follow(o, dt) {
    const d = o.def; const g = this.g; const tgt = g.sys.entities(d.target)[0];
    if (!tgt) { this.why = `${d.id}: nobody to follow (${d.target})`; return; }
    if (tgt.lead && tgt.lead.back && (tgt.lead.t || 0) % tgt.lead.back > tgt.lead.back - 2.7) { g.state.speed = 0; this.why = `${d.id}: he looks back, standing still`; return; }
    const lead = tgt.lead; const goal = lead && lead.goal ? g.onGround(g.kmToF0(lead.goal)) : this.posOf(routeEnd(d, g.runner.ctx));
    const behind = goal ? flat(tgt.pos).sub(flat(goal)) : V(1, 0, 0); if (behind.lengthSq() < 1e-6) behind.set(1, 0, 0);
    const catchM = isChase(d) ? Number(P(d, 'catch_m')) || 3 : 0;
    // the gap to keep: a chase closes in; a band [min, max] (keep_between_m / keep_distance_m, or a min and a leash)
    // keeps a little beyond its min, well inside its max; else 5 m
    const num = (k) => (typeof P(d, k) === 'number' ? P(d, k) : 0);
    const lo = num('min_distance_m') || num('min_m') || num('min_gap_m') || num('keep_distance_m') || between(d, 0);
    const hi = num('max_distance_m') || num('leash_m') || num('max_gap_m') || num('keep_within_m') || num('max_m') || num('lose_distance_m') || between(d, 1);
    const gap = catchM ? catchM * 0.5 : lo > 0 ? Math.min(lo + Math.max(2, Math.min(6, hi ? (hi - lo) * 0.2 : 3)), hi ? hi - 3 : 1e9) : 5;
    const want = this.feet.behind(tgt, gap, behind.normalize());          // in his steps, as a player follows: never a spot in a house beside him
    // someone (the followed one, a guard) must not see the player: creep after him out of their view, never jump
    if (this.watched(want) && flat(want).distanceTo(flat(g.heroF0())) < 45) { this.sneakTo(want, 3, dt, `${d.id}: following ${d.target}`); return; }
    const lane = g.sys.chase && g.sys.chase.n === tgt ? g.sys.chase : null; if (lane) { this.travel(lane.next(g.heroF0()), SPRINT * 0.85, dt, 0.3, d.id); this.why = `${d.id}: after ${d.target} through the lanes`; return; }
    const ride = g.sys.pieces && g.sys.pieces.after(tgt); if (ride) { this.feet.hunt = true; this.travel(ride, 11, dt, 0.3, d.id); this.why = `${d.id}: riding after ${d.target}`; return; }          // (along his way, set_pieces.js)
    // (a player who hunts somebody by chariot lets the team gallop until he has him; at a canter, and a trot for the last 22 m, he
    // stayed 27 m behind for good: ch16_shalya_takes_the_reins, lost three times)
    this.feet.hunt = !!(catchM && this.feet.seat);
    if (this.opts.honest) this.travel(want, this.feet.hunt ? 11 : g.sys.vehicle ? SPEED.chariot : catchM ? SPRINT : SPEED.run, dt, 0.3, d.id);
    else if (flat(want).distanceTo(flat(g.heroF0())) > 30) this.jump(want); else this.travel(want, SPEED.chariot * 1.2, dt, 0.3, d.id);
    // long roads: the led one is skipped along too (the engine's skip journey takes the followed target)
    if (goal && !this.opts.honest && flat(tgt.pos).distanceTo(flat(goal)) > LONG_M) {
      const on = g.sys.ways.before(goal, tgt.pos, 200) || goal.clone().addScaledVector(behind, 200);          // (on the way there: never in a house or behind a wall)
      g.sys.moveThing(tgt, g.onGround(on.clone()));
      // the rest of the column (people walking to the same place) is skipped along with it, just behind it
      const where = (lead && lead.location) || routeEnd(d, g.runner.ctx); let k = 0;
      for (const n of g.npcs.values()) if (n !== tgt && n.task === 'walk_to' && n.taskArgs && n.taskArgs.location === where && flat(n.pos).distanceTo(flat(goal)) > 200) g.sys.moveThing(n, g.sys.ways.beside(on, on.clone().addScaledVector(behind, 2 + 2 * k++)));
      this.note('journey', 'roads over 1.5 km are skipped to their last 200 m (as the engine\'s skip journey)');
    }
    this.why = `${d.id}: following ${d.target}`;
  }
  do_drive_chariot(o, dt) {
    if (!this.g.runner.ctx.playerVehicle) this.g.sys.mount(o.def);
    if (Number(P(o.def, 'seconds')) > 0) { this.weave(o, dt); return; }
    const lane = this.opts.honest && this.g.sys.karna && this.g.sys.karna.way(o.def); if (lane) { this.feet.hunt = true; this.travel(lane, Math.min(8, this.speedFor(o)), dt, 0, `${o.def.id}: the free side of the lane`); return; }          // (through the crowd: karna_day.js)
    // (a player drives after the ones he is to catch, where the marker is; not to the place they are going to)
    const run = P(o.def, 'chase'), p = this.opts.honest && isChase(o.def) && typeof run === 'string' && this.posOf(run); if (p) { this.travel(p, this.speedFor(o), dt, 5, `${o.def.id}: after ${run}`); return; }
    this.do_go_to(o, dt);
  }
  // a battle from the chariot: round the foes in bowshot, a new point every few seconds, now nearer, now farther, sometimes back
  weave(o, dt) {
    const g = this.g, L = [P(o.def, 'range_of') || []].flat().flatMap((id) => g.sys.entities(id)).filter((x) => !x.down && !x.gone).map((x) => x.pos), at = this.posOf(this.placeOf(o)); if (!L.length && at) L.push(at); if (!L.length) { this.why = `${o.def.id}: nobody there`; return; }
    const R = L[0] === at ? o.radius(10) : (P(o.def, 'range_m') || [0, 120])[1], c = V(); for (const x of L) c.add(flat(x)); c.divideScalar(L.length); const h = flat(g.heroF0()), W = this.weaving && this.weaving.o === o ? this.weaving : (this.weaving = { o, side: 1, t: -9, q: null });
    if (!W.q || this.simT - W.t > 6 || flat(W.q).distanceTo(h) < 7) {
      W.t = this.simT; if (Math.random() < 0.3) W.side = -W.side; const a = Math.atan2(h.x - c.x, h.z - c.z);
      for (let k = 0; k < 10; k++) { const b = a + W.side * (0.35 + Math.random() * 0.5 + k * 0.12), r = R * (0.3 + Math.random() * 0.25), q = g.onGround(c.clone().add(V(Math.sin(b) * r, 0, Math.cos(b) * r))); W.q = q; if (this.feet.reach(q).pts) break; if (k === 5) W.side = -W.side; }
    }
    this.travel(W.q, this.speedFor(o), dt, 5, `${o.def.id}: weaving, ${Math.round(o.held)} of ${o.durationS} s`);
  }
  do_race(o, dt) {
    const g = this.g; const r = g.sys.race;
    if (!r) { this.why = `${o.def.id}: no race running`; return; }
    const mark = r.route[r.next]; if (!mark) { this.why = `${o.def.id}: finished, waiting`; return; }
    const p = g.onGround(g.kmToF0(mark.km));
    this.travel(p, g.sys.vehicle || this.feet.seat ? 9.5 : SPEED.run, dt, 11, `${o.def.id} mark ${r.next + 1}/${r.route.length}`);
  }
  // done_when helpers: move away for distance_greater, closer for distance_less
  helpCondition(c, o, dt) {
    if (!c) return;
    if (c.type === 'all' || c.type === 'any') { for (const x of c.of || []) this.helpCondition(x, o, dt); return; }
    if (c.type === 'distance_greater' || c.type === 'distance_less') {
      const other = this.posOf(c.npc ?? c.location ?? c.entity); if (!other) return;
      const g = this.g, h = g.heroF0(); const dir = flat(h).sub(flat(other)); if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0); dir.normalize();
      const want = c.type === 'distance_greater' ? c.meters + 10 : Math.max(0.5, c.meters * 0.5);
      const spot = () => { for (let k = 0; k < 12; k++) { const q = g.onGround(other.clone().addScaledVector(dir.clone().applyAxisAngle(V(0, 1, 0), (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5), want)); if (this.feet.reach(q).pts) return q; } return other.clone().addScaledVector(dir, want); };
      if (!this.helpAt || this.simT - this.helpAt.t > 4 || this.helpAt.c !== c) this.helpAt = { t: this.simT, c, q: spot() };
      this.travel(this.helpAt.q, SPEED.run, dt, 0.5, 'done_when distance');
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
      peek: (fn) => fn(self.g, self),    // debugging from a test: autopilot().peek((g, ap) => g.arch)
    };
  }
  report() {
    const g = this.g; const r = g.runner; const c = r.ctx || r.lastCtx;
    const unknown = [...new Set(g.log.filter((l) => /unknown (objective type|action|condition type)/.test(l)).map((l) => l.replace(/^\[mission [^\]]+\] /, '')))];
    const active = r.ctx ? r.tracker.active.map((o) => ({ id: o.def.id, type: o.def.type, state: o.state, optional: !!o.def.optional })) : [];
    return {
      mode: this.opts.honest ? 'honest' : 'shortcuts', jumps: this.feet.report(), held: this.feet.held(), ways: g.sys.ways.state(),
      status: this.status, why: this.why, tap: this.tap || null, paused: this.paused, played: (this.played || []).slice(), def: g.def ? g.def.id : null, shot: this.shot, startMode: this.startMode, mission: r.state, stage: c ? c.stageId : null, stages: c ? [...c.stagesReached] : [],
      objectives: active, done: c ? [...c.doneObjectives] : [], fails: this.fails, result: r.lastResult,
      simSeconds: Math.round(this.simT), stageAt: { ...(this.stageAt || {}) }, frames: this.frames, teleports: this.teleports, skippedKm: Math.round(this.skippedKm * 10) / 10,
      choices: this.choices.slice(-20), prereqs: this.prereqs.slice(0, 30), notes: Object.fromEntries(this.notes), unknown, gaps: g.sys.gaps, sys: g.sys.state(),
      log: g.log.slice(-25),
    };
  }
}
export const KNOWN_TYPES = Object.keys(OBJECTIVES);
void flatM;
