// One text at a time in free roam (review of the first hour, point 9: after the first mission five texts came at once,
// over the horse the player had just been given).  The feed lines and the card of the next mission stand in a queue:
// the most important first, the next one when the last is gone.  What the player asked for or must answer (a hint, a
// toast, speech) is not queued: the queue waits for it.
//   - before the first free roam (the opening battle, the first mission) nothing of it is shown: it waits;
//   - first the horse alone (opening.js): the "Next" line hides, the next mission's card comes first when the town opened;
//   - a meter the player does not know yet (Dharma, respect, level, Kirti) is explained the first time it matters, one
//     per mission (flags hint.meter_*); the line itself never waits for that: it comes without the explanation, and the
//     next one explains;
//   - "someone nearby needs help" goes before all else: he is near only now;
//   - nothing is dropped but that line when nobody waits for him there any more, or when it is 90 s old (it waited 20 s: with the
//     "What next?" card open he never heard that someone called),
//     and the least important line when more than 14 wait.
// Inside later missions the feed is as it was.  The older tests (no title screen) play on undisturbed: ?next=1 turns it on.
const W = {
  en: {
    dharma: 'Good deeds raise it. Cruel ones lower it.', respect: 'People who respect you help you.',
    level: 'It grows with every mission.', kirti: 'Your fame: how much you have done.',
  },
  hi: {
    dharma: 'भले काम से बढ़ता है, क्रूरता से घटता है।', respect: 'जो आपका सम्मान करते हैं, वे मदद करते हैं।',
    level: 'हर मिशन से बढ़ता है।', kirti: 'आपका यश: आपने कितना कर लिया।',
  },
};
const PRIO = { event: 7, teaser: 6, mem: 5, dharma: 4, respect: 3, info: 2, level: 1, kirti: 1 };
// the first free minutes, after the first mission: seven lines came one on the heels of the other for a minute and a half.  The most
// useful comes first (the next mission, then help near him, work and rumours, then the one lesson), with a rest of EARLY_GAP_S between
// two; what only counts something (respect, level, fame) waits till these minutes are over
const EARLY = { teaser: 9, event: 8, info: 6, mem: 5, dharma: 4 }, EARLY_S = 120, EARLY_GAP_S = 9, EARLY_TEASER_S = 6;
const GAP_S = 0.7, LESSON_S = 8, TEASER_S = 20, STALE_S = 90, OLD_HAND = 5, MOST = 14;
const on = (e) => !!e && e.classList.contains('on');

const meterOf = (kind, key) => (key === 'dharma' || (!key && /\bband\b/.test(kind)) ? 'dharma' : /^st:/.test(key || '') ? 'respect' : key === 'level' || key === 'rank' ? 'level' : key === 'kirti' ? 'kirti' : null);

export class OneText {
  constructor(g) {
    this.g = g; this.q = []; this.t = 0; this.gap = 0; this.log = [];
    const P = g.params, direct = P.has('skipintro') || P.has('mission') || P.get('title') === '0' || (navigator.webdriver && P.get('title') !== '1');
    this.off = !g.campaign || (navigator.webdriver && direct && P.get('next') !== '1');
    const hud = g.hud; if (this.off) return;
    this.line = hud.consequence.bind(hud); this.card = hud.teaser.bind(hud);
    hud.consequence = (html, kind = 'info', secs = 6, key) => this.feed(html, kind, secs, key);
    hud.teaser = (info) => { this.q = this.q.filter((x) => x.k !== 'teaser'); this.add({ k: 'teaser', info }); };
    hud.waits = (key) => this.q.some((x) => x.key === key);                       // (a sum goes on while its line waits: game.js)
    hud.forget = (key) => { this.q = this.q.filter((x) => x.key !== key); };
    g.bus.on('MissionStarted', () => {
      this.q = this.q.filter((x) => x.k !== 'teaser');
      for (const x of hud.feed.querySelectorAll('.event_blue, .event_red, .event_white')) x.remove();      // help somewhere near: not into the first talk of a mission
    });
    const s = document.createElement('style'); s.textContent = 'body.one-text #game-ui .g-next { display: none; } #game-ui .g-feedline .ot-why { display: block; font-weight: 400; font-size: 0.93em; line-height: 1.3; color: #e8dcc0; } #game-ui .g-feedline:has(.ot-why) { display: block; white-space: normal; overflow: visible; max-height: none; -webkit-line-clamp: none; }'; document.head.appendChild(s);
  }
  passed() { return this.g.hub.missionLog.passed.size; }
  knows(m) { return !m || this.passed() > OLD_HAND || !!this.g.flags.get('hint.meter_' + m); }
  mayTeach() { const at = this.g.flags.get('hint.meter_at'); return !this.g.runner.busy && (at == null || at === false || this.passed() > at); }
  feed(html, kind, secs, key) {
    const g = this.g, m = meterOf(kind, key);
    // a line on the screen is rewritten in place; inside a mission (not the first) known things are said at once
    if (this.knows(m) && ((g.runner.busy && this.passed() > 0) || (key && !g.runner.busy && this.shows(key)))) { this.line(html, kind, secs, key); return; }
    if (key && key !== 'mem') this.q = this.q.filter((x) => x.key !== key);
    this.add({ k: key === 'mem' ? 'mem' : /^event_/.test(kind) ? 'event' : m || 'info', html, kind, secs, key, meter: m });
  }
  shows(key) { return [...this.g.hud.feed.children].some((x) => x.dataset.key === key && !x.classList.contains('out')); }
  add(x) { x.at = this.t; x.n = this.n = (this.n || 0) + 1; this.q.push(x); if (this.q.length > MOST) { const least = [...this.q].sort((a, b) => PRIO[a.k] - PRIO[b.k] || a.n - b.n)[0]; this.q = this.q.filter((y) => y !== least); } }
  early() { return this.passed() <= 1 && this.sinceTown < EARLY_S; }
  horseFirst() { const o = this.g.opening; return !!o && (o.step === 'wait' || o.step === 'horse'); }
  // the horse, the title card and the master's last words (opening.js): the rest waits until the town has opened
  settling() { const o = this.g.opening; return this.horseFirst() || (!!o && o.step === 'town'); }
  // something is being said or shown now
  busy() {
    const g = this.g, h = g.hud;
    return !!(g.coldOpen || g.coldFight || g.cine || g.passShown || g.passResult || g.failInfo || g.choice || g.runner.dialogue.current || h.render.sub ||
      on(h.hintBox) || on(h.chapterBox) || on(h.teaserBox) || document.getElementById('title2') || document.querySelector('.nx:not(.out)') || h.feed.querySelector('.g-feedline:not(.out)') || (g.feel && g.feel.busy()));     // (a moment of feel.js on the screen)
  }
  tick(dt) {
    if (this.off) return;
    const g = this.g, o = g.opening; this.t += dt;
    this.sinceTown = o && o.step === 'done' && this.wasStep && this.wasStep !== 'done' ? 0 : (this.sinceTown ?? 1e9) + dt; if (o) this.wasStep = o.step;
    const quiet = this.horseFirst() || on(g.hud.teaserBox);
    if (quiet !== this.quiet) { this.quiet = quiet; document.body.classList.toggle('one-text', quiet); }
    const L = g.campaign.live, calls = !!L && !L.started;
    this.q = this.q.filter((x) => !(/^event_/.test(x.kind || '') && (!calls || this.t - x.at > STALE_S)));
    if (!this.q.length || g.runner.busy || this.settling() || this.busy()) { this.gap = 0; return; }
    const E = this.early(), P = E ? EARLY : PRIO; if ((this.gap += dt) < (E && this.sinceTown > EARLY_TEASER_S + 1 ? EARLY_GAP_S : GAP_S)) return;
    const x = this.ready().sort((a, b) => P[b.k] - P[a.k] || a.n - b.n)[0]; if (!x) return;
    this.q = this.q.filter((y) => y !== x); this.gap = 0; this.show(x);
  }
  // what may be shown now (the next mission's card waits for a while of freedom)
  ready() {
    const o = this.g.opening, E = this.early(), wait = E ? EARLY_TEASER_S : TEASER_S; if (E && this.sinceTown < wait) return [];
    return this.q.filter((x) => (E && !EARLY[x.k] ? false : x.k !== 'teaser' || (this.sinceTown >= wait && !(o && o.step === 'town'))));
  }
  show(x) {
    const g = this.g; const teach = !this.knows(x.meter) && this.mayTeach(); this.log.push(x.k + (teach ? '!' : '')); if (this.log.length > 40) this.log.shift();
    if (x.k === 'teaser') { this.card(x.info); return; }
    if (!teach) { this.line(x.html, x.kind, x.secs, x.key); return; }
    g.flags.set('hint.meter_' + x.meter, true); g.flags.set('hint.meter_at', this.passed());
    this.line(`${x.html}<span class="ot-why">${(W[g.hud.lang] || W.en)[x.meter]}</span>`, x.kind, LESSON_S, x.key);
  }
  // the "What next?" card comes when nothing is said and nothing waits to be said
  clear() { return this.off || (!this.settling() && !this.busy() && !this.ready().length && !(this.early() && this.sinceTown < EARLY_TEASER_S + 1)); }
  // the "What next?" card names the next mission itself (medals_ui.js)
  told() { this.q = this.q.filter((x) => x.k !== 'teaser'); }
  reset() { this.q = []; this.gap = 0; }
  state() { return { off: this.off, waiting: this.q.map((x) => x.k), log: this.log.slice(), quiet: !!this.quiet, busy: this.off ? null : this.busy() }; }
}
