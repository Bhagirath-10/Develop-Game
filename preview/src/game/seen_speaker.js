// He who speaks is seen.  A talk that is no cutscene leaves the camera behind the player: the prince told the driver of the
// new city's race what he wanted to know from inside his house, 22 m off, and the player heard him and saw a wall.
// Is it the talk a goal waits for, and is the person who speaks there but out of the picture or behind a wall, a house or a
// thing for the first half second of his line, and stands the player still, then the scene's own camera shows him while he
// speaks (scene_shot.js: the same one a cutscene has).  With the last line the picture is the player's again, as he left it.
// Can he be seen, nothing at all is changed.  Nobody is moved for it: who stands where stays as it is.
import { seenFrom } from './scene_shot.js';

const LOOK_S = 0.5, EVERY_S = 0.1, STILL = 0.25;          // so long he is looked for, so often; slower than this (m/s) is standing
const own = (o, conv) => ((o.params && o.params.conversation) ?? o.target) === conv;

export class SeenSpeaker {
  constructor(g) {
    this.g = g; this.line = null; this.back = null; this.answers = new Set(); this.log = [];
    const b = g.bus;
    b.on('DialogueStarted', (e) => { if (this.back && g.cine && g.cine.conv !== e.conversation) this.stop(); });
    b.on('DialogueFinished', () => { this.stop(); this.line = null; });
    b.on('ChoiceOffered', () => { this.stop(); this.line = null; });
    // (what he says to the answer belongs to the talk, though the goal is done with the answer)
    b.on('ChoiceMade', (e) => { const c = this.ctx && this.ctx.conversation(e.conversation), x = c && (c.choices || []).find((q) => q.id === e.choiceId); if (x && x.then && this.isGoals(e.conversation)) this.answers.add(x.then); });
    b.on('StageStarted', () => this.answers.clear());
  }
  get ctx() { return this.g.runner.ctx || this.g.runner.lastCtx; }
  isGoals(conv) { const s = this.ctx && this.ctx.stage; return !!s && (s.objectives || []).some((o) => !o.optional && own(o, conv)); }
  waited(conv) { const c = this.ctx, s = c && c.stage; return this.answers.has(conv) || (!!s && (s.objectives || []).some((o) => !o.optional && own(o, conv) && !c.doneObjectives.has(o.id))); }
  // a line of a talk without bars begins
  begin(e) {
    const g = this.g, cur = g.runner.dialogue.cur, n = e.speaker && e.speaker !== 'hero' && e.speaker !== 'narrator' && e.speaker !== g.hub.world.heroId ? g.npcByMission(e.speaker) : null;
    this.line = null; const ok = n && !n.gone && !n.animalObj && cur && cur.conv.id === e.conversation && cur.conv.kind !== 'cutscene' && this.waited(e.conversation);
    // (the next line is his too, or of another who is as hidden from where the player stands: the picture does not go to and fro)
    if (this.back) { if (ok && n.loaded && this.calm() && !this.sees(n, this.back.cam) && this.show(n, e)) return; this.stop(); }
    if (ok) this.line = { e, n, t: 0, next: 0 };
  }
  // no fight, no chase, no small game, nobody hunts him, and he stands
  calm() {
    const g = this.g, h = g.c.heroControls, M = h && h.mount, x = M && (M.driving ? M.chariot : M.riding ? M.horse : null), T = g.runner.tracker;
    if (g.choice || g.failInfo || g.passShown || g.camOverride || g.bigChoice || g.aiming || (g.sys && (g.sys.mg || g.sys.dark)) || (g.heat && g.heat.level > 0) || (h && h.melee && h.melee.foes && h.melee.foes().length)) return false;
    if (T && T.active.some((o) => o.state === 'active' && !o.def.optional && (o.durationS > 0 || o.chase))) return false;
    return Math.abs(g.state.speed || 0) < STILL && !(x && Math.abs(x.speed || 0) > STILL) && !(M && (M.driving || M.riding) && M.gait > 0);
  }
  sees(n, cam) { return seenFrom(this.g, cam, n); }
  // once a picture, before the camera is placed: g.camera is still the player's own of the picture before
  tick(dt) {
    const g = this.g, L = this.line;
    if (this.back) { if (!g.cine || !g.cine.lent) this.back = null; else if (g.runner.dialogue.paused || g.failInfo || (g.sys && g.sys.mg)) this.stop(); return; }
    if (!L || g.cine) return;
    if (!g.runner.dialogue.cur || g.runner.dialogue.cur.conv.id !== L.e.conversation || L.n.gone) { this.line = null; return; }
    if (g.runner.dialogue.paused || !L.n.loaded) return;
    L.t += dt; L.next -= dt; if (L.next > 0) return; L.next = EVERY_S;
    if (this.sees(L.n, g.camera)) { this.line = null; return; }
    if (L.t >= LOOK_S && this.calm()) { if (!this.show(L.n, L.e)) this.line = null; }
  }
  // the scene's camera for this line; false: from no side is he seen (then the picture stays the player's)
  show(n, e) {
    const g = this.g, s = g.state, was = g.cine;
    g.cine = { conv: e.conversation, shot: null, lent: true, line: e, who: { speaker: n, listener: 'hero', e, about: null, tale: false, told: null } };
    const sh = g.shot(); if (!sh || g.cine.who.fault) { this.log.push({ who: n.npcId, conv: e.conversation, not: g.cine.who.fault || 'no picture' }); g.cine = was; return false; }
    if (!this.back) { this.back = { cam: g.camera.clone(), yaw: s.camYaw, pitch: s.camPitch }; g.hud.letterboxOn(true); }
    n.lookUntil = performance.now() + 4000; this.line = null; this.log.push({ who: n.npcId, conv: e.conversation, line: e.index }); return true;
  }
  // the picture is his again: the same place, the same turn, and a thumb that lay on the glass steers nothing before it moves
  stop() {
    const g = this.g, B = this.back; if (!B) return; this.back = null; if (!g.cine || !g.cine.lent) return;
    g.cine = null; if (!g.bigChoice) g.hud.letterboxOn(false); g.setLens(null); const s = g.state; s.camYaw = B.yaw; s.camPitch = B.pitch; g.camera.position.copy(B.cam.position); g.camera.quaternion.copy(B.cam.quaternion);
    const ui = g.c.heroControls && g.c.heroControls.ui; if (ui && ui.restStick) ui.restStick();
  }
}
