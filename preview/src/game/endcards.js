// The cards at the edges of the story (doc 18 OB2, OB6, CE5):
//  - OB2  the first time the hero rides out of a gate of Hastinapura after the first mission (the master lent him his
//         mare, flag ch01.horse_lent), a quiet title card: a cut to sunrise, the music swells, RATHAYUGA in Latin and
//         Devanagari with its subtitle in both.  Once a save (flag title2.shown), about six seconds, a Skip button
//         (touch) or Enter / Esc (keys); the hero keeps the reins under it (GoT's title drop while riding).
//         "Out of the gate": from inside the walls (a square of 975 m round the city's middle, measured from the four
//         gates in curio_spots.js) to 25 m outside them, on a horse or a chariot, with no cut on the way (a jump of
//         more than 40 m between two looks, fast travel or a load, starts the watch again), out of missions and talks.
//  - OB6  the first choice with Dharma at stake (ch01: the retainer's gossip, the river rumour, Ekalavya) shows the
//         Dharma wheel over the answers, and its needle moves when he answers.  Under it the soft line "Your deeds will
//         decide how this story ends." if the title card after the cold open did not show it (ui.js), else "Your choice
//         turns the wheel".  Once a save (flag ob6.wheel).
//  - CE5  after the war (flag game.complete, the last mission passed and its ending played): free roam goes on in a
//         quiet world (Stri and Shanti Parva): the picture duller, flatter and cooler (render/look.js setMood), half the
//         townsfolk stay indoors by day too (townlife.js quiet), and now and then someone near him speaks of the dead.
//         A card on the way in: "After the war", "Endings found n / 4".  The eve of the last day is ui/eve.js.
//         After one of the fourteen last missions the life that follows is told by afterwards.js: its own share of that quiet world, its own
//         people, words and work; the cards and the voices in the street are lent from here.
import { EW, NAME, ew } from './endcards_words.js';
import { dharmaWheelSvg } from './hud.js';
import { foundEndings, endingsShown } from './campaign.js';
import { audio } from '../audio/audio.js';
import { Afterwards, FLAG_OF } from './afterwards.js';

export const OB6 = { lineSeen: false };            // the title card after the cold open showed the line (ui.js)
const CITY = 'hastinapura', CITY_KM = { x: 9.0, y: 9.4 };
const WALL_KM = 0.4875, IN_KM = WALL_KM - 0.02, OUT_KM = WALL_KM + 0.025;
const CARD_S = 6.2;
export const MOOD = { sat: 0.7, contrast: 0.95, warm: 0.35, exposure: 0.86, gain: [0.93, 0.94, 0.98] };
const QUIET = 0.5;                                  // the share of the townsfolk who stay indoors after the war
const MOURN_S = [28, 50];                           // seconds between two lines of mourning near him
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rnd = (a, b) => a + Math.random() * (b - a);

const CSS = `
#title2 { position: fixed; inset: 0; z-index: 40; pointer-events: none; display: flex; align-items: center; justify-content: center; animation: t2in 0.9s ease-out; }
#title2.out { opacity: 0; transition: opacity 0.9s; }
#title2 .t2-bar { position: absolute; left: 0; right: 0; height: 9vh; background: #050302; }
#title2 .t2-bar.top { top: 0; } #title2 .t2-bar.bot { bottom: 0; }
#title2 .t2-glow { position: absolute; inset: 0; background: radial-gradient(ellipse 70% 55% at 50% 50%, rgba(10, 6, 2, 0.55), rgba(10, 6, 2, 0) 70%); }
#title2 .t2-mid { position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; }
#title2 small { font: 500 clamp(11px, 1.6vw, 14px)/1 system-ui, sans-serif; letter-spacing: 0.38em; padding-left: 0.38em; text-transform: uppercase; color: #e3a72f; text-shadow: 0 1px 6px #000; animation: t2rise 1.4s; }
#title2 h1 { margin: 2px 0 0; font: 600 clamp(34px, 8vw, 84px)/1 var(--disp, serif); letter-spacing: 0.22em; padding-left: 0.22em; color: #f3d08a; text-shadow: 0 0 26px rgba(227, 120, 30, 0.5), 0 2px 10px #000; animation: t2rise 1.8s; }
#title2 b { font: 500 clamp(22px, 4.4vw, 44px)/1.15 var(--deva, "Tiro Devanagari Hindi", "Noto Sans Devanagari", serif); color: #f6e7c2; text-shadow: 0 2px 10px #000; animation: t2rise 2.2s; }
#title2 i { display: block; width: min(260px, 40vw); height: 1px; margin: 6px 0 4px; background: linear-gradient(90deg, transparent, #e3a72f, transparent); }
#title2 em { font: italic 400 clamp(14px, 2vw, 20px)/1.25 var(--disp, serif); letter-spacing: 0.08em; color: #efe3c8; text-shadow: 0 1px 6px #000; animation: t2rise 2.6s; }
#title2 em.dev { font: 400 clamp(14px, 2vw, 19px)/1.3 var(--deva, "Noto Sans Devanagari", serif); font-style: normal; letter-spacing: 0.02em; }
#title2 button { margin-top: 10px; pointer-events: auto; min-height: 30px; padding: 4px 18px;
  background: rgba(10, 6, 3, 0.6); border: 1px solid rgba(243, 208, 138, 0.4); border-radius: 16px; color: #efe3c8; font: 500 13px/1 system-ui, sans-serif; cursor: pointer; }
body.hero-touch #title2 .t2-bar { display: none; }        /* touch: the HUD's buttons stay clear (the rider keeps the reins) */
body.hero-touch #title2 button { min-height: 36px; }
@keyframes t2in { from { opacity: 0; } to { opacity: 1; } }
@keyframes t2rise { 0% { opacity: 0; transform: translateY(8px); } 40% { opacity: 0; } 100% { opacity: 1; transform: none; } }
body.title2-on #minimap, body.title2-on #radar, body.title2-on .hc-radar, body.title2-on .g-next, body.title2-on .g-teaser, body.title2-on .g-chapter, body.title2-on .g-prompt,
body.title2-on .g-feed, body.title2-on .g-dharma, body.title2-on .g-hint, body.title2-on #labels, body.title2-on .pt-chip { visibility: hidden !important; }
#ob6 { position: fixed; left: 50%; top: max(12vh, 52px); transform: translateX(-50%); z-index: 25; pointer-events: none; display: flex; flex-direction: column; align-items: center; gap: 4px;
  text-align: center; animation: t2in 0.6s; max-width: 92vw; }
#ob6.out { opacity: 0; transition: opacity 0.8s; }
#ob6 .wh { width: 58px; height: 58px; filter: drop-shadow(0 1px 4px rgba(0,0,0,0.8)); }
#ob6 .needle { transform: rotate(var(--a, 0deg)); transition: transform 1.1s cubic-bezier(.3,1.4,.5,1); }
#ob6 span { font: italic 500 15px/1.3 var(--serif, serif); color: #f3d08a; text-shadow: 0 1px 4px #000, 0 0 12px rgba(0,0,0,0.9); }
#ob6.hi span { font-family: var(--deva, "Noto Sans Devanagari", serif); font-style: normal; }
body.hero-touch #ob6 { top: max(9vh, 34px); } body.hero-touch #ob6 .wh { width: 44px; height: 44px; } body.hero-touch #ob6 span { font-size: 13px; }
#ob6.row { flex-direction: row; gap: 8px; padding: 2px 10px; border-radius: 14px; background: rgba(10, 6, 3, 0.6); } #ob6.row .wh, body.hero-touch #ob6.row .wh { width: 26px; height: 26px; }
body.ob6-over #game-ui .g-top { visibility: hidden; }
.en-btns { flex-wrap: wrap; padding-bottom: 18px; }     /* (a padding: the roll's own is lost at the end of the scroll) */
.en-credits { inset: 10vh 0; }      /* the credits scroll between the letterbox bars: the buttons are never under one */
.ui-btn.eve { display: inline-flex; flex-direction: column; align-items: center; gap: 2px; }
.ui-btn.eve small { font-size: 11px; opacity: 0.75; letter-spacing: 0.04em; text-transform: none; }
.sv-card.eve { border-color: rgba(243, 208, 138, 0.7); }
.sv-card.eve .sv-pic:empty { background: radial-gradient(circle at 50% 70%, rgba(227, 120, 30, 0.35), rgba(10, 6, 2, 0.9)); }
`;
let styled = false;
export function endcardsCss() { if (styled) return; styled = true; const st = document.createElement('style'); st.id = 'endcards-css'; st.textContent = CSS; document.head.appendChild(st); }

export class EndCards {
  constructor(g) {
    this.g = g; this.log = [];
    this.gate = { was: null, last: null, t: 0, shown: 0, skipped: 0, at: null };
    this.wheel = { shown: 0, el: null, line: null };
    this.after = { on: false, t: 0, next: rnd(10, 18), said: 0, last: null, cards: 0 };
    endcardsCss(); this.life = new Afterwards(g, this);
    g.bus.on('ChoiceOffered', (e) => this.onChoice(e));
    g.bus.on('ChoiceMade', () => this.afterChoice());
    if (g.campaign) g.campaign.on('Dharma', (e) => this.needle(e.to));
    addEventListener('keydown', (e) => { if (this.cardEl && (e.code === 'Enter' || e.code === 'Escape')) { e.preventDefault(); e.stopImmediatePropagation(); this.closeCard(true); } }, true);
  }
  get hc() { return this.g.c.heroControls || null; }
  lang() { return this.g.hud.lang === 'hi' ? 'hi' : 'en'; }
  w(k) { return ew(this.lang(), k); }
  // the menus are over the world (the title, the opening, an ending): no card, no mood
  menus() { const b = document.body.classList; return b.contains('ui-title-on') || b.contains('ui-intro-on'); }
  quiet() {
    const g = this.g, r = g.runner;
    return !r.busy && !r.dialogue.current && !g.cine && !g.choice && !g.passShown && !g.passResult && !g.failInfo && !g.coldOpen && !g.endingRunning && !g.bigChoice &&
      !(g.autopilot && g.autopilot.on) && !this.menus();
  }

  tick(dt) {
    this.t = (this.t || 0) + dt;
    this.gate.t += dt; if (this.gate.t >= 0.2) { this.watchGate(); this.gate.t = 0; }
    if (this.wheel.dropAt != null && this.t >= this.wheel.dropAt) this.dropWheel();
    // (an answer that ends the mission: "Mission passed" comes in the same place)
    if (this.wheel.el && (this.g.passResult || this.g.passShown || this.g.failInfo)) { const el = this.wheel.el; this.dropWheel(); el.remove(); }
    if (this.wheel.el && this.gate.t === 0) this.placeWheel();
    this.afterWar(dt); this.life.tick(dt);
  }

  // ---------------------------------------------------------------- OB2: the title card at the gate
  city() { const s = this.g.sys && this.g.sys.settlements && this.g.sys.settlements.get(CITY); return s ? { x: s[0], y: s[1] } : CITY_KM; }
  watchGate() {
    const g = this.g, f = g.flags, G = this.gate;
    if (f.get('title2.shown') || !(f.get('ch01.horse_lent') || f.get('ch01_school_of_arms.done'))) { G.was = null; G.last = null; return; }
    const h = this.hc; if (!h) return;
    const me = g.hub.world.playerPosition(), c = this.city();
    const d = Math.max(Math.abs(me.x - c.x), Math.abs(me.y - c.y));
    if (G.last && Math.hypot(me.x - G.last.x, me.y - G.last.y) > 0.04) G.was = null;          // a cut: watch again
    G.last = { x: me.x, y: me.y };
    if (d < IN_KM) G.was = 'in';
    else if (d > OUT_KM) {
      const riding = !!(h.mount.riding || h.mount.driving);
      if (G.was === 'in' && riding && this.quiet()) { this.log.push('out of the gate'); this.titleCard(); }
      G.was = 'out';
    }
  }
  titleCard() {
    const g = this.g; g.flags.set('title2.shown', true); this.gate.shown++;
    this.gate.at = g.hub.world.playerPosition();
    // sunrise: a cut to the next dawn (the day goes on from there; the campaign's clock knows: campaign.js timePassed)
    const h = g.hour; const dawn = h >= 5 && h < 8.5;
    const sunrise = () => {
      if (!dawn) { if (h >= 8.5 && g.sys) g.sys.day = (g.sys.day || 1) + 1; g.setHour(6); if (g.campaign) { g.campaign.clockBucket = null; g.campaign.timePassed(); } }
    };
    if (dawn) sunrise(); else g.fadeThen(sunrise);
    const s = audio.music; if (s) s.sting('swell');
    this.log.push('title card' + (dawn ? '' : ' (a cut to dawn)'));
    const el = document.createElement('div'); el.id = 'title2'; el.dataset.ui = 'title2';
    el.innerHTML = `<div class="t2-glow"></div><div class="t2-bar top"></div><div class="t2-bar bot"></div>` +
      `<div class="t2-mid"><small>${esc(this.w('dawn'))}</small><h1>${esc(NAME.latin)}</h1><b lang="hi">${esc(NAME.dev)}</b><i></i>` +
      `<em>${esc(NAME.sub)}</em><em class="dev" lang="hi">${esc(NAME.subDev)}</em>` +
      `<button type="button" data-ui="title2_skip">${esc(this.w('skip'))}</button></div>`;
    el.querySelector('button').addEventListener('click', (e) => { e.stopPropagation(); this.closeCard(true); });
    document.body.appendChild(el); document.body.classList.add('title2-on');
    this.cardEl = el;
    clearTimeout(this.cardT); if (!this.holdCards) this.cardT = setTimeout(() => this.closeCard(false), CARD_S * 1000);
  }
  closeCard(skipped) {
    const el = this.cardEl; if (!el) return;
    this.cardEl = null; clearTimeout(this.cardT);
    if (skipped) { this.gate.skipped++; this.log.push('title card skipped'); }
    document.body.classList.remove('title2-on');
    el.classList.add('out'); setTimeout(() => el.remove(), skipped ? 350 : 900);
  }

  // ---------------------------------------------------------------- OB6: the Dharma wheel at the first real choice
  onChoice(e) {
    const g = this.g; if (g.flags.get('ob6.wheel')) return;
    const ctx = g.runner.ctx; const conv = ctx && ctx.conversation(e.conversation);
    const stake = (conv?.choices || []).some((c) => (c.effects || []).some((a) => a.do === 'add_dharma' && a.amount));
    if (!stake) return;
    g.flags.set('ob6.wheel', true); this.wheel.shown++;
    const line = OB6.lineSeen ? this.w('wheel') : this.w('deeds'); OB6.lineSeen = true;
    this.wheel.line = line; this.log.push('wheel at ' + e.conversation);
    this.dropWheel();
    const el = document.createElement('div'); el.id = 'ob6'; el.dataset.ui = 'ob6_wheel'; if (this.lang() === 'hi') el.classList.add('hi');
    el.innerHTML = `${dharmaWheelSvg()}<span>${esc(line)}</span>`;
    document.body.appendChild(el); this.wheel.el = el;
    this.needle(g.progress.dharma || 0); this.placeWheel();
  }
  // just over the answers (the choice box at the bottom; its height depends on the answers and the screen)
  placeWheel() {
    const el = this.wheel.el, cb = this.g.hud.choiceBox; if (!el || !cb || !cb.classList.contains('on')) return;
    const r = cb.getBoundingClientRect(); if (!r.height) return;
    el.style.left = `${Math.round(r.left + r.width / 2)}px`; el.style.top = 'auto'; el.style.bottom = `${Math.round(innerHeight - r.top + 6)}px`;
    // room between the objective line and the answers: on a small phone with a two-line objective the wheel stood on it.
    // Then the wheel is small, beside its words; with no room even for that the objective waits till the answer
    const ob = this.g.hud.objBox, o = ob && ob.classList.contains('on') ? ob.getBoundingClientRect().bottom : 0;
    const room = r.top - 6 - o, need = document.body.classList.contains('hero-touch') ? 66 : 82;
    el.classList.toggle('row', !!o && room < need);
    document.body.classList.toggle('ob6-over', !!o && room < 28);
  }
  needle(v) { const el = this.wheel.el; if (!el) return; const a = `${Math.round((Math.max(-100, Math.min(100, v)) / 100) * 1500) / 10}deg`; el.style.setProperty('--a', a); this.wheel.a = a; }
  // after the answer the needle moves (the campaign's Dharma event), then the wheel goes (2.6 s of play later)
  afterChoice() { if (this.wheel.el) this.wheel.dropAt = (this.t || 0) + 2.6; }
  dropWheel() { const el = this.wheel.el; if (!el) return; this.wheel.el = null; document.body.classList.remove('ob6-over'); this.wheel.dropAt = null; el.classList.add('out'); setTimeout(() => el.remove(), 800); }

  // ---------------------------------------------------------------- CE5: after the war
  afterWar(dt) {
    const g = this.g, A = this.after;
    const on = !!g.flags.get('game.complete') && !g.endingRunning && !g.coldOpen && !this.menus();
    if (on !== A.on) this.setAfter(on);
    if (!on || this.life.id) return;          // (his own life goes on: afterwards.js)
    A.t += dt;
    if (A.t < A.next || !this.quiet()) return;
    A.next = A.t + rnd(MOURN_S[0], MOURN_S[1]);
    this.mourn();
  }
  setAfter(on) {
    const g = this.g, A = this.after; A.on = on; this.log.push(on ? 'after the war' : 'the war not over');
    this.applyAfter();
    if (on) { A.t = 0; A.next = rnd(10, 18); if (!g.flags.get(FLAG_OF[(g.heroes && g.heroes.active) || 'p_sainik'])) this.afterCard(); }
  }
  // the light and the empty streets: all of it after the old endings, a share of it after the fourteen (afterwards.json)
  applyAfter() {
    const g = this.g, on = this.after.on, s = this.life.share(), k = s.mood, to = (a, b) => a + (b - a) * k;
    const looks = g.c.looks; if (looks && looks.setMood) looks.setMood(!on ? null : k === 1 ? MOOD : { sat: to(1, MOOD.sat), contrast: to(1, MOOD.contrast), warm: to(0, MOOD.warm), exposure: to(1, MOOD.exposure), gain: MOOD.gain.map((x) => to(1, x)) });
    const town = g.townlife; if (town && town.setQuiet) town.setQuiet(!on ? 0 : s.quiet ?? QUIET);
  }
  // where he lives now, and how: the same card (afterwards.js)
  lifeCard(place, title, line) {
    const b = this.g.hud.chapterBox; if (!b) return; this.after.cards++; b.innerHTML = `<small>${esc(place)}</small><h1>${esc(title)}</h1><em>${esc(line)}</em>`; b.dataset.ui = 'life_card';
    b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); clearTimeout(this.afterT); this.afterT = setTimeout(() => b.classList.remove('on'), 7000);
  }
  // "After the war" and the endings found so far, once on the way in
  afterCard() {
    const b = this.g.hud.chapterBox; if (!b) return;
    const n = foundEndings().length; this.after.cards++;
    b.innerHTML = `<small>${esc(this.w('place'))}</small><h1>${esc(this.w('after'))}</h1><em>${esc(this.w('found'))} ${n} / ${endingsShown().length}</em>`;
    b.dataset.ui = 'after_card';
    b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
    clearTimeout(this.afterT); this.afterT = setTimeout(() => b.classList.remove('on'), 7000);
  }
  // someone near him speaks of the dead (a townsperson of the street, townlife.js people)
  mourn() { return this.call(null); }
  // text: what he says; without it a line of the dead.  The people of the street are asked too when it is about his own life (range)
  call(words, range = 0) {
    const h = this.hc, town = this.g.townlife; if (!h || !town || !h.social) return false;
    const me = h.state.pos, city = range && this.g.city; let best = null, bd = range || 12;
    for (const n of city ? [...town.people(), ...city.people()] : town.people()) {
      if (n.away || n.busy || !n.obj || !n.obj.visible || (range && n.c && /gopu|boy|girl/.test(n.c.id || ''))) continue;
      const d = Math.hypot(n.obj.position.x - me.x, n.obj.position.z - me.z); if (d < bd) { bd = d; best = n; }
    }
    const near = !best && words ? this.life.nearest(me, range) : null; if (!best && !near) return false;
    const L = EW[this.lang()].mourn; let text = words || L[Math.floor(Math.random() * L.length)];
    if (!words && text === this.after.last) text = L[(L.indexOf(text) + 1) % L.length];
    h.social.say(best ? h.actorFor('walker', best) : h.actorFor('mission', near), text);
    this.after.last = text; this.after.said++; this.log.push((words ? 'calls: ' : 'mourning: ') + text);
    return true;
  }

  testApi() {
    const o = this;
    return {
      state: () => {
        const g = o.g, me = g.hub.world.playerPosition(), c = o.city(), looks = g.c.looks, town = g.townlife;
        return { log: o.log.slice(-12), gate: { was: o.gate.was, shown: o.gate.shown, skipped: o.gate.skipped, card: !!o.cardEl, d_km: Math.round(Math.max(Math.abs(me.x - c.x), Math.abs(me.y - c.y)) * 1000) / 1000 },
          flags: { title2: !!g.flags.get('title2.shown'), wheel: !!g.flags.get('ob6.wheel'), complete: !!g.flags.get('game.complete') },
          wheel: { shown: o.wheel.shown, on: !!o.wheel.el, line: o.wheel.line, a: o.wheel.el ? o.wheel.el.style.getPropertyValue('--a') : null, lastA: o.wheel.a || null },
          after: { on: o.after.on, said: o.after.said, last: o.after.last, cards: o.after.cards, mood: looks ? looks.mood : null, quiet: town ? town.quiet || 0 : null,
            away: town ? town.people().filter((n) => n.away).length : null, people: town ? town.people().length : null,
            goingIn: town ? town.people().filter((n) => n.away || (n.tl && n.tl.mode === 'indoors')).length : null },
          hour: Math.round(g.hour * 10) / 10, music: audio.music ? { ...audio.music.stings } : null };
      },
      // the walls' middle and half size (km), for a test that rides out
      city: () => ({ ...o.city(), wall: WALL_KM, in: IN_KM, out: OUT_KM }),
      mourn: () => o.mourn(),
      closeCard: () => { o.closeCard(true); return true; },
      // a test on a slow machine keeps the next card up until it is skipped (else it goes after CARD_S seconds)
      holdCards: (on) => { o.holdCards = !!on; return CARD_S; },
    };
  }
}
