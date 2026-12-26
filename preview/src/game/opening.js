// The first freedom (doc 18 OB5, OB2, OB3): at the pass of the first mission (ch01_school_of_arms sets flag
// ch01.horse_lent) the armoury master lends the hero his old mare.  The horse is brought to him (mount.js, the hero's
// own horse from now on), with one hint ("Take the horse") and a blip on the map.  When he first sits on it, a quiet
// title card ("Hastinapura · Ride where you like") marks that the game is his now, and the town opens with a few
// things to be curious about, one after the other: a crier calls a rumour (a place marked on the map, echoes.js), a
// line names side work open near him (a blue blip of the campaign), and the first chance meeting on the road comes
// sooner (encounters.js).  If he does not get on the horse, the town opens anyway after a short while.
// Kept in the save by flags: ch01.horse_taken (he got on it), opening.town (the town was opened).
import { ow } from '../ui/opening_words.js';
import { registerBlipKind } from '../ui/radar_kinds.js';
import { flatM } from './mission.js';

const MISSION = 'ch01_school_of_arms';
registerBlipKind('horse', { shape: 'circle', color: '#c08a4a', size: 10, edge: true, route: 2, label: { en: ow('en', 'horse_blip'), hi: ow('hi', 'horse_blip') } });

export class Opening {
  constructor(g) {
    this.g = g; this.step = null; this.t = 0; this.log = []; this.hooks = [];
    g.bus.on('MissionEnded', (e) => { if (e.passed && e.missionId === MISSION) this.arm(); });
  }
  get hc() { return this.g.c.heroControls || null; }
  lang() { return this.g.hud.lang === 'hi' ? 'hi' : 'en'; }
  w(k, o) { return ow(this.lang(), k, o); }
  reset() { this.step = null; this.t = 0; this.hooks = []; this.said = []; this.g.hud.clearBlip('open:horse'); if (this.g.oneText) this.g.oneText.reset(); }
  // after a load: a lent horse not taken yet comes again
  fromFlags() { const f = this.g.flags; this.reset(); if (f.get('ch01.horse_lent') && !f.get('ch01.horse_taken')) this.arm(); else if (f.get('ch01.horse_taken') && !f.get('opening.town')) this.step = 'town'; }
  arm() { this.step = 'wait'; this.t = 0; this.log.push('armed'); }
  // E (and its prompt) by the lent mare takes it, before a talk with the master who stands there too.  Not in the ring of a
  // mission he can start: the button there said Mount and put him on her, and the mission could not be started (turned to
  // her he still mounts: hero.js contextNow)
  wantsMount() { const h = this.hc; return this.step === 'horse' && !this.g.triggers.offered && !!h && !h.mount.riding && !h.mount.driving && h.mount.horseNear(3); }
  wrap() {
    const g = this.g, h = this.hc; if (this.wrapped || !h) return; this.wrapped = true;
    const interact = g.interact.bind(g);
    g.interact = () => (this.wantsMount() ? h.mount.mount() : interact());
    const prompt = g.updatePrompt.bind(g);
    g.updatePrompt = () => { prompt(); if (this.wantsMount()) g.hud.prompt('E', h.w('mount')); };
  }
  free() {
    const g = this.g;
    return !g.runner.busy && !g.passShown && !g.passResult && !g.inputLocked() && !g.coldOpen && !(g.autopilot && g.autopilot.on) && !g.runner.dialogue.current;
  }
  tick(dt) {
    if (!this.step || (this.step === 'done' && !this.hooks.length)) return;
    const g = this.g, h = this.hc; if (!h) return;
    this.t += dt; this.all = (this.all || 0) + dt;
    // the timed lines of this beat
    for (const x of this.hooks) if (!x.done && this.tAll() >= x.at) { x.done = true; try { x.fn(); } catch (e) { g.hub.log('opening: ' + e.message); } }
    if (this.hooks.length) this.hooks = this.hooks.filter((x) => !x.done);
    if (this.step === 'wait') {
      this.wrap();
      if (!this.free()) { this.t = 0; return; }
      if (this.t < 1) return;
      // the master's words, and his mare is brought; then the hint (one text at a time); the rest of his words when the
      // hero sits on her
      this.say('master_horse_1', 3.4);
      const m = h.mount;
      if (m.horse) m.comeTo(m.horse); else m.spawnHorse().catch(() => {});
      this.step = 'horse'; this.t = 0; this.log.push('horse brought');
      this.later(3.6, () => { if (this.step === 'horse') g.hud.showHint(this.w('take_horse'), 12); });
    } else if (this.step === 'horse') {
      const x = h.mount.horse;
      if (x && !h.mount.riding) g.hud.setBlip('open:horse', { pos: g.f0ToKm(x.pos.clone().sub(g.root.position)), kind: 'horse' });
      if (h.mount.riding) {
        g.flags.set('ch01.horse_taken', true); g.hud.clearBlip('open:horse'); g.hud.showHint(null);
        this.card(); this.later(7.6, () => this.say('master_horse_2', 3.4)); this.step = 'town'; this.t = -7.5; this.log.push('mounted');
      } else if (this.t > 45 && this.free()) { g.hud.clearBlip('open:horse'); this.say('master_horse_2', 3.4); this.step = 'town'; this.t = 0; this.log.push('not mounted: the town opens anyway'); }
    } else if (this.step === 'town') {
      if (this.t < 4 || !this.free()) return;
      this.openTown(); this.step = 'done'; this.log.push('town open');
    }
  }
  tAll() { return this.all || 0; }
  later(s, fn) { this.hooks.push({ at: this.tAll() + s, fn, done: false }); }
  say(k, secs) { const g = this.g; if (g.runner.dialogue.current) return; (this.said = this.said || []).push(k); g.hud.showSubtitle('npc_o_armoury_master', this.w(k), secs, { kind: 'opening' }); this.later(secs, () => { if (g.hud.render.sub && g.hud.render.sub.text === this.w(k)) g.hud.showSubtitle(null); }); }
  // OB2: a quiet card at the first moment of freedom
  card() {
    const b = this.g.hud.chapterBox; if (!b) return;
    b.innerHTML = `<small>${this.w('title')}</small><h1>${this.w('free_place')}</h1><em>${this.w('free_line')}</em>`;
    b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
    clearTimeout(this.cardT); this.cardT = setTimeout(() => b.classList.remove('on'), 7000);
    this.shown = (this.shown || 0) + 1;
  }
  // the town opens: a rumour now, side work a little later, the first chance meeting sooner
  openTown() {
    const g = this.g; g.flags.set('opening.town', true);
    const got = { rumour: null, work: null, meeting: null };
    if (g.echoes) { const line = g.echoes.cry('rumour'); got.rumour = g.echoes.st.rumour ? g.echoes.st.rumour.id : null; if (!got.rumour && line) got.rumour = 'told'; }
    this.later(9, () => {
      const cam = g.campaign; if (!cam) return;
      const me = g.hub.world.playerPosition();
      const list = cam.openSide().map((m) => ({ m, p: m.place ? g.location(m.place) : null })).filter((x) => x.p).sort((a, b) => flatM(me, a.p) - flatM(me, b.p));
      const pick = list[0]; if (!pick) return;
      const title = g.text(pick.m.title);
      g.hud.consequence(`<b>?</b> ${esc(this.w('work', { title }))}`, 'info', 9);
      got.work = pick.m.id; this.log.push('work ' + pick.m.id);
    });
    if (g.encounters) { const e = g.encounters; e.nextAt = Math.min(e.nextAt, e.freeT + 35); got.meeting = Math.round(e.nextAt - e.freeT); }
    this.got = got;
  }
  testApi() {
    const o = this;
    return {
      state: () => ({ step: o.step, t: Math.round(o.t * 10) / 10, log: o.log.slice(-10), got: o.got || null, card: o.shown || 0,
        said: (o.said || []).slice(), horse: o.hc && o.hc.mount.horse ? { state: o.hc.mount.horse.state, dist: Math.round(o.hc.mount.horse.pos.distanceTo(o.hc.state.pos) * 10) / 10 } : null, riding: !!(o.hc && o.hc.mount.riding),
        blip: o.g.hud.blips.has('open:horse'), flags: { lent: !!o.g.flags.get('ch01.horse_lent'), taken: !!o.g.flags.get('ch01.horse_taken'), town: !!o.g.flags.get('opening.town') } }),
      arm: () => { o.arm(); return true; },
    };
  }
}
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
