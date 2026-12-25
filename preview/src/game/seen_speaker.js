// He who speaks is seen.  A talk that is no cutscene leaves the camera behind the player: the prince told the driver of the
// new city's race what he wanted to know from inside his house, 22 m off, and the player heard him and saw a wall.
// Only for a talk that says so itself ("show_speaker" of a conversation), and what is said to the answer belongs to it: is it
// the talk a goal waits for, and is he who speaks there but out of the picture, behind a wall, a house or a thing, or too far
// off to be known, for the first half second of his line, and stands the player still, then the scene's own camera shows him while he speaks
// (scene_shot.js: the same one a cutscene has), and the player's face when he answers in between.  With the last line, and
// for the answers, the picture is the player's again, as he left it.  Can he be seen, nothing is changed.  Nobody is moved for
// it.  A talk without the field never comes here (game.js speakerSeen).
import { seenFrom } from './scene_shot.js';

const LOOK_S = 0.5, EVERY_S = 0.1, STILL = 0.25, KNOWN_M = 12;          // so long he is looked for, so often; slower than this (m/s) is standing; from further off (m from the camera) nobody is known on a phone: a head is 6 points high there, and a wheel or the car's own flag covers him
const own = (o, conv) => ((o.params && o.params.conversation) ?? o.target) === conv;

export class SeenSpeaker {
  constructor(g) {
    this.g = g; this.line = null; this.back = null; this.answers = new Set(); this.log = [];
    const b = g.bus;
    b.on('DialogueFinished', (e) => { this.stop(); this.line = null; this.answers.delete(e.conversation); });
    b.on('ChoiceOffered', () => { this.stop(); this.line = null; });
    // (what he says to the answer belongs to the talk, though the goal is done with the answer)
    b.on('ChoiceMade', (e) => { const c = this.ctx && this.ctx.conversation(e.conversation), x = c && (c.choices || []).find((q) => q.id === e.choiceId); if (x && x.then && this.isGoals(e.conversation)) this.answers.add(x.then); });
    b.on('MissionStarted', () => this.answers.clear());
  }
  get ctx() { return this.g.runner.ctx || this.g.runner.lastCtx; }
  isGoals(conv) { const s = this.ctx && this.ctx.stage; return !!s && (s.objectives || []).some((o) => !o.optional && own(o, conv)); }
  waited(conv) { const c = this.ctx, s = c && c.stage; return this.answers.has(conv) || (!!s && (s.objectives || []).some((o) => !o.optional && own(o, conv) && !c.doneObjectives.has(o.id))); }
  // a line of a talk without bars begins
  begin(e) {
    const g = this.g, cur = g.runner.dialogue.cur, me = e.speaker === 'hero' || e.speaker === g.hub.world.heroId, n = e.speaker && e.speaker !== 'hero' && e.speaker !== 'narrator' && e.speaker !== g.hub.world.heroId ? g.npcByMission(e.speaker) : null;
    this.line = null; const ok = (this.answers.has(e.conversation) || (cur && cur.conv.show_speaker)) && n && !n.gone && !n.animalObj && cur && cur.conv.id === e.conversation && cur.conv.kind !== 'cutscene' && this.waited(e.conversation);
    // (he answers him, and the other has something more to say: his face, as in any scene)
    if (this.back && me && cur && cur.conv.id === e.conversation && this.calm() && cur.conv.lines.slice(e.index + 1).some((l) => l.speaker === this.with.npcId) && this.show('hero', e)) return;
    // (the next line is his too, or of another who is as hidden from where the player stands: the picture does not go to and fro)
    if (this.back) { if (ok && n.loaded && this.calm() && !this.sees(n, this.back.cam) && this.show(n, e)) return; this.stop(); }
    if (ok) this.line = { e, n, at: performance.now(), next: 0, wait: 2 };
  }
  // no fight, no chase, no small game, nobody hunts him, and he stands
  calm() {
    const g = this.g, h = g.c.heroControls, M = h && h.mount, x = M && (M.driving ? M.chariot : M.riding ? M.horse : null), T = g.runner.tracker;
    if (g.choice || g.failInfo || g.passShown || g.camOverride || g.bigChoice || g.aiming || (g.sys && (g.sys.mg || g.sys.dark)) || (g.heat && g.heat.level > 0) || (h && h.melee && h.melee.foes && h.melee.foes().length)) return false;
    if (T && T.active.some((o) => o.state === 'active' && !o.def.optional && (o.durationS > 0 || o.chase))) return false;
    return Math.abs(g.state.speed || 0) < STILL && !(x && Math.abs(x.speed || 0) > STILL) && !(M && (M.driving || M.riding) && M.gait > 0);
  }
  sees(n, cam) { return this.g.face(n).distanceTo(cam.position) < KNOWN_M && seenFrom(this.g, cam, n); }
  // once a picture, before the camera is placed: g.camera is still the player's own of the picture before
  tick(dt) {
    const g = this.g, L = this.line;
    if (this.back) { if (!g.cine || !g.cine.lent) this.back = null; else if (g.runner.dialogue.paused || g.failInfo || (g.sys && g.sys.mg)) this.stop(); return; }
    if (!L || g.cine) return;
    if (!g.runner.dialogue.cur || g.runner.dialogue.cur.conv.id !== L.e.conversation || L.n.gone) { this.line = null; return; }
    if (g.runner.dialogue.paused || !L.n.loaded) return;
    if (L.wait-- > 0) return;          // (the first pictures of a line may still be another camera's: a cut, a flight)
    L.next -= dt; if (L.next > 0) return; L.next = EVERY_S;
    if (this.sees(L.n, g.camera)) { this.line = null; return; }
    if (performance.now() - L.at >= LOOK_S * 1000 && this.calm()) { if (!this.show(L.n, L.e)) this.line = null; }
  }
  // the scene's camera for this line; false: from no side is he seen (then the picture stays the player's)
  show(n, e) {
    const g = this.g, s = g.state, was = g.cine;
    g.cine = { conv: e.conversation, shot: null, lent: true, line: e, who: { speaker: n, listener: n === 'hero' ? this.with : 'hero', e, about: null, tale: false, told: null } };
    const sh = g.shot(); if (!sh || g.cine.who.fault) { this.log.push({ who: n.npcId || n, conv: e.conversation, not: g.cine.who.fault || 'no picture' }); g.cine = was; return false; }
    if (!this.back) { this.back = { cam: g.camera.clone(), yaw: s.camYaw, pitch: s.camPitch }; g.hud.letterboxOn(true); }
    if (n !== 'hero') { n.lookUntil = performance.now() + 4000; this.with = n; } this.line = null; this.log.push({ who: n.npcId || n, conv: e.conversation, line: e.index }); return true;
  }
  // the picture is his again: the same place, the same turn, and a thumb that lay on the glass steers nothing before it moves
  stop() {
    const g = this.g, B = this.back; if (!B) return; this.back = null; if (!g.cine || !g.cine.lent) return;
    g.cine = null; if (!g.bigChoice) g.hud.letterboxOn(false); g.setLens(null); const s = g.state; s.camYaw = B.yaw; s.camPitch = B.pitch; g.camera.position.copy(B.cam.position); g.camera.quaternion.copy(B.cam.quaternion);
    const ui = g.c.heroControls && g.c.heroControls.ui; if (ui && ui.restStick) ui.restStick();
  }
}
