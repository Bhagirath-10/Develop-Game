// The feel of missions and daily work (doc 18, the GTA feel the owner asked for on Dec 22): the moments round the
// mission logic, never the logic itself.
//   start     a short cinematic: black bars, the camera sweeping down from a high wide view onto the hero, a music
//             swell, the start card's title revealed, and the place stamp ("School of Arms · Hastinapura · Morning")
//   beats     a new objective slides in with a soft whoosh; a palm-leaf letter that comes while he rides is a "call":
//             a doota rides beside him and the words come as a card (read, so its way mark is set)
//   passed    the last blow in slow motion; the gold "Mission passed" band with the title and the money, Dharma and
//             Kirti counting up, the victory sting, a warm grade; then the card (journey.js) comes in under it
//   failed    the world drains of colour, the band "Mission failed" (or "Fainted") with the reason; the card with
//             Retry comes in quickly
//   fainted   his strength at nothing outside a mission: slow motion, grey, "Fainted", a dip to black (he wakes)
//   seized    the watch takes him (heat.js bust): grey, "Seized by the watch" and the fine
//   jobs      a side job (activities.js) starts with its title band and a drum; ends with Won / Lost and the pay
//             counting up; a win in the town draws a cheer from the people near (they turn to him), and a good deed
//             near the watch gets a nod from the nearest watchman
//   camera    shake on blows given and taken (Settings: camera shake, less motion), the start sweep
// Cheap: DOM only on these moments; per frame a few numbers (the hero's strength, the timers, the camera offset).
import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import { fw, TOWNS, POI_TOWN } from './feel_words.js';
import { PW } from '../ui/patra_words.js';
import { kirtiOf, srcOfGame } from './kirti.js';
import { PH } from '../render/phone.js';
import { turnHead } from '../people.js';
import { sweepFrom, sweepSide } from './camclear.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _ray = new THREE.Raycaster(), _d = V(), _e = V(), _f = V(), _a = V(), _b = V(), _c = V(), _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _o = new THREE.PerspectiveCamera();      // (a camera: lookAt turns its -z to the point)
const JOB_KINDS = ['courier', 'malla', 'archery', 'race', 'bounty'];
const CHEER_KINDS = new Set(['malla', 'archery', 'race', 'bounty']);
const SWEEP_S = 2.4, BARS_S = 2.6, STAMP_M = 150;          // the name of a place is shown so near it

export function attachFeel(g, ctl, c) { const f = new Feel(g, ctl, c); g.feel = f; return f; }

// the card has come in with the band's movement; without that class its own movement would start again, and it blinked half a second after it stood there
const stayCard = () => { for (const e of document.querySelectorAll('#game-ui .g-screen.on > *')) e.style.animation = 'none'; };

export class Feel {
  // c: { camera, state, looks, tune, ui, world, walkers() }
  constructor(g, ctl, c) {
    this.g = g; this.h = ctl; this.c = c;
    this.slow = null; this.shakeA = 0; this.shakeP = 0; this.sweep = null; this.barsT = 0; this.fx = null; this.fxNow = null;
    this.hpWas = null; this.faintT = 0; this.lastDown = -1e9; this.t = 0; this.callQ = []; this.call = null; this.nodT = 0; this.nods = [];
    this.n = { intro: 0, passed: 0, failed: 0, fainted: 0, seized: 0, call: 0, jobStart: 0, jobEnd: 0, cheer: 0, nod: 0, slowmo: 0, shake: 0, objective: 0 };
    this.log = [];
    this.dom(); this.listen(); this.wrapObjective();
  }
  lang() { return this.g.hud.lang === 'hi' ? 'hi' : 'en'; }
  // a moment of ours on the screen (one_text.js waits for it: one text at a time)
  busy() { return !!(this.bandNow || this.call || this.stampEl.classList.contains('on')); }
  // someone talks, a scene plays, a fight is on: a moment waits for the end of it (never over a fight or a talk)
  talking() {
    const g = this.g, h = this.h;
    return !!(g.cine || g.choice || g.runner.dialogue.current || g.hud.render.sub || (h && h.melee && h.melee.foes && h.melee.foes().length));
  }
  w(k, v) { return fw(this.lang(), k, v); }
  note(s) { this.log.push(s); if (this.log.length > 30) this.log.shift(); }
  playing() { const u = this.c.ui; return !u || u.mode === 'play'; }
  motion() { const t = this.c.tune; return t ? (t.motion ?? 1) : 1; }

  // ------------------------------------------------------------ the layer over the game's HUD
  dom() {
    css();
    const root = this.root = document.createElement('div'); root.id = 'feel-ui';
    root.innerHTML = '<div class="fx-bars"><i></i><i></i></div><div class="fx-stamp"></div><div class="fx-band"></div><div class="fx-call"></div><div class="fx-black"></div>';
    const gu = document.getElementById('game-ui');
    if (gu && gu.parentNode) gu.parentNode.insertBefore(root, gu.nextSibling); else document.body.appendChild(root);
    this.bars = root.querySelector('.fx-bars'); this.stampEl = root.querySelector('.fx-stamp'); this.bandEl = root.querySelector('.fx-band');
    this.callEl = root.querySelector('.fx-call'); this.blackEl = root.querySelector('.fx-black');
    // the pass and fail screens of the HUD: seen as they come (whoever draws them)
    const scr = this.g.hud.screen;
    this.mo = new MutationObserver(() => this.onScreen());
    this.mo.observe(scr, { attributes: true, attributeFilter: ['class'] });
  }

  // ------------------------------------------------------------ the bus
  listen() {
    const b = this.g.bus, g = this.g;
    b.on('MissionStarted', (e) => this.onStart(e));
    b.on('MissionPassed', () => { this.passAt = this.t; this.stingsAt = this.victories(); this.onPassedLogic(); });
    b.on('MissionFailed', (e) => { this.failE = e; });
    b.on('MissionRetry', () => { this.grade(null); this.band(null); });
    b.on('MissionEnded', (e) => { if (!e.passed) this.grade(null); this.sweep = null; this.barsT = 0; this.bars.classList.remove('on'); });
    b.on('NpcHurt', (e) => { if (e.byPlayer) this.shake(0.03); });
    b.on('NpcDown', (e) => { if (!e.fled) { this.lastDown = this.t; this.shake(0.06); this.lastFight = this.t; this.checkLastBlow(); } });
    b.on('Busted', (e) => this.onSeized(e));
    b.on('PatraLetter', (e) => this.onLetter(e));
    b.on('ActivityStarted', (e) => this.onJobStart(e));
    b.on('ActivityEnded', (e) => this.onJobEnd(e));
    b.on('DharmaChanged', (e) => { if ((e.amount || 0) > 0) this.nodNear(); });
    g.bus.on('StageStarted', () => { if (this.g.runner.ctx) this.atStage = this.t; });
  }
  victories() { const m = audio.music; return m && m.stings ? m.stings.victory || 0 : 0; }

  // ------------------------------------------------------------ the start
  onStart(e) {
    const g = this.g, def = g.def || (g.runner.ctx && g.runner.ctx.def); if (!def) return;
    this.n.intro++; this.note('start ' + e.missionId);
    this.grade(null); this.band(null);
    // before: what the purse, Dharma and Kirti were (the passed band counts what was earned since)
    this.at0 = { money: g.money || 0, dharma: g.progress.dharma || 0, kirti: this.kirti() };
    const story = def.chapter != null;
    const side = this.playing() && this.motion() > 0 ? this.sweepWay() : 0; if (side) this.sweep = { t: 0, side };
    this.barsT = BARS_S; this.bars.classList.add('on');
    document.body.classList.add('fx-intro'); clearTimeout(this._introT);
    this._introT = setTimeout(() => document.body.classList.remove('fx-intro'), 2600);
    try { if (audio.music && story) audio.music.sting('swell'); } catch { /* no sound yet */ }
    this.stamp(def);
  }
  // the place stamp: the place of the mission, the town near it, the time of day
  stamp(def) {
    if (!this.stampWords(def)) return;
    this.stampDef = def;
    // (it comes once the start card has gone: the two lay over each other on a phone; doc 20)
    this.stampWait = 0.4; this.stampAge = 0; this.stampEl.classList.remove('on');
  }
  // its words, written again when it is shown: the first step of the mission sets the hour after this, and the ride may be
  // long ("NIGHT" stood in the sunshine)
  stampWords(def) {
    const g = this.g, L = this.lang();
    const loc = def.trigger?.location ?? def.giver?.location; const l = loc && g.locs && g.locs.get(loc);
    const place = l && l.name ? (L === 'hi' ? l.name.hi || l.name.en : l.name.en) : '';
    const town = l && l.at && (TOWNS[l.at.settlement] || TOWNS[POI_TOWN[l.at.poi]]); const tn = town ? town[L === 'hi' ? 1 : 0] : '';
    const tod = this.c.timeName ? this.w(this.c.timeName()) : '';
    if (!place && !tn) return false;
    this.stampEl.innerHTML = `<b>${esc(place || tn)}</b><span>${esc([place ? tn : '', tod].filter(Boolean).join(' · '))}</span>`;
    this.lastStamp = this.stampEl.textContent; return true;
  }

  // ------------------------------------------------------------ a new objective: slide in, a soft whoosh
  wrapObjective() {
    const hud = this.g.hud, orig = hud.setObjective.bind(hud);
    hud.setObjective = (text, id) => {
      const was = hud.render.objective; orig(text, id);
      if (text && text !== was && this.g.runner.state === 'stage') {
        this.n.objective++;
        hud.objBox.classList.remove('fx-in'); void hud.objBox.offsetWidth; hud.objBox.classList.add('fx-in');
        try { audio.play('arrow_whoosh', { bus: 'ui', gain: 0.16, rate: 0.62, prio: 2, as: 'fx_objective' }); } catch { /* no sound yet */ }
      }
    };
  }

  // ------------------------------------------------------------ the last blow: slow motion when it ends the fight
  checkLastBlow() {
    const g = this.g; if (!g.runner || g.runner.state !== 'stage') return;
    // a frame later the runner has counted the blow: no foe left standing near him means it was the last
    clearTimeout(this._lbT);
    this._lbT = setTimeout(() => {
      const h = this.h; const near = h && h.melee ? h.melee.foes().length : 0;
      const left = g.sys ? g.sys.foes().filter((f) => !f.down && !f.dead).length : 0;
      if (!near && !left) this.slowmo(0.3, 1.3, 'last blow');
    }, 30);
  }
  onPassedLogic() { if (this.t - this.lastDown < 1.5 && !this.slow) this.slowmo(0.3, 1.2, 'last blow'); }
  slowmo(k, secs, why) {
    if (this.motion() === 0) k = Math.max(k, 0.6);
    this.slow = { t: 0, dur: secs, k }; this.n.slowmo++; this.note('slowmo ' + why);
  }
  // the factor on the game's time (main.js: dt): eases into k, holds, eases out
  timeScale() {
    const s = this.slow; if (!s) return 1;
    const f = s.t / s.dur, into = Math.min(1, s.t / 0.08), out = f < 0.65 ? 1 : 1 - ease((f - 0.65) / 0.35);
    return 1 - (1 - s.k) * into * out;
  }
  shake(a) { a *= (this.c.tune ? this.c.tune.shake ?? 1 : 1) * Math.min(1, this.motion()); if (a <= 0) return; this.shakeA = Math.min(0.2, Math.max(this.shakeA, a)); this.n.shake++; }

  // ------------------------------------------------------------ the pass and fail screens
  // the name of the place goes when a result card opens (it stood across the card's Retry button)
  dropStamp() { clearTimeout(this._stampT); this.stampEl.classList.remove('on'); }
  onScreen() {
    const s = this.g.hud.screen, on = s.classList.contains('on');
    const pass = on && s.classList.contains('pass'), fail = on && s.classList.contains('fail');
    if (pass && !this.passShown) { this.passShown = true; this.dropStamp(); this.showPassed(); }
    if (!pass && this.passShown) { this.passShown = false; this.band(null); this.grade(null); document.body.classList.remove('fx-passed'); }
    if (fail && !this.failShown) { this.failShown = true; this.dropStamp(); this.showFailed(); }
    if (!fail && this.failShown) { this.failShown = false; this.band(null); this.grade(null); document.body.classList.remove('fx-failed'); }
  }
  showPassed() {
    const g = this.g, def = g.def; this.n.passed++; this.note('passed');
    const replay = !!document.querySelector('.g-screen.pf-done.rp');
    const a = this.at0 || { money: g.money || 0, dharma: g.progress.dharma || 0, kirti: null };
    const k1 = this.kirti();
    const stats = replay ? [] : [
      // (the pay, the same number as on the card after it: what he spent or paid as a fine on the way was taken off here)
      [(def && def.rewards && def.rewards.nishka) || Math.round(((g.money || 0) - a.money) * 100) / 100, this.w('nishka'), 'money'],
      [(g.progress.dharma || 0) - a.dharma, this.w('dharma'), 'dharma'],
      [a.kirti != null && k1 != null ? Math.round((k1 - a.kirti) * 10) / 10 : 0, this.w('kirti') + ' %', 'kirti'],
    ].filter((x) => x[0]);
    this.lastStats = stats.map((x) => [x[0], x[2]]);
    document.body.classList.add('fx-passed');
    this.band('pass', this.w('passed'), def ? g.text(def.title) : '', stats, 2.1);
    this.grade({ sat: 1.18, exp: 1.06, gain: [1.05, 1.0, 0.9] });
    // the victory sting (unless the fight's own just sounded)
    try { if (audio.music && this.victories() === (this.stingsAt ?? this.victories())) audio.music.sting('victory'); } catch { /* no sound yet */ }
    clearTimeout(this._passT); this._passT = setTimeout(() => { if (!this.hold) { stayCard(); document.body.classList.remove('fx-passed'); } }, 3200);
  }
  showFailed() {
    const e = this.failE || {}; this.n.failed++; this.note('failed ' + (e.failId || ''));
    const died = e.failId === 'died';
    document.body.classList.add('fx-failed');
    this.band(died ? 'faint' : 'fail', this.w(died ? 'fainted' : 'failed'), died ? this.w('failed') : (this.g.failInfo && this.g.failInfo.why) || '', [], 1.4);
    this.grade({ sat: 0.18, exp: 0.82, gain: [1.0, 0.97, 0.95] });
    clearTimeout(this._failT); this._failT = setTimeout(() => { if (!this.hold) { stayCard(); document.body.classList.remove('fx-failed'); } }, 1500);
  }
  // fainted outside a mission (hero.js: he falls, wakes with a little strength)
  onFaint() {
    this.n.fainted++; this.note('fainted');
    this.slowmo(0.3, 1.4, 'fainted');
    this.band('faint', this.w('fainted'), this.w('fainted_sub'), [], 2.4);
    this.grade({ sat: 0.15, exp: 0.8, gain: [1, 0.97, 0.95] }, 2.8);
    // a dip to black: the short cut
    clearTimeout(this._blackT);
    this._blackT = setTimeout(() => { this.blackEl.classList.add('on'); setTimeout(() => this.blackEl.classList.remove('on'), 700); }, 1500);
    try { if (audio.music) audio.music.sting('defeat'); } catch { /* no sound yet */ }
  }
  onSeized(e) {
    this.n.seized++; this.note('seized');
    const line = e && e.fine > 0 ? this.w('seized_fine', { n: Math.round(e.fine * 100) / 100 }) : this.w('seized_free');
    this.band('seized', this.w('seized'), line, [], 2.6);
    this.grade({ sat: 0.2, exp: 0.85, gain: [0.97, 0.98, 1.02] }, 2.6);
    try { audio.play('dundubhi', { bus: 'ui', gain: 0.7, prio: 3, as: 'fx_seized' }); } catch { /* no sound yet */ }
  }

  bandLater(...args) { if (this.talking() && !this.hold) this.bandQ = { args, age: 0 }; else this.band(...args); }
  // the big band across the screen: kind, the word, a line under it, numbers that count up; secs on screen (0: until null)
  band(kind, word, line, stats = [], secs = 0) {
    const el = this.bandEl; clearTimeout(this._bandT); cancelAnimationFrame(this._countF);
    if (!kind) { el.className = 'fx-band'; this.bandNow = null; return; }
    this.lastBand = { kind, word, line };
    el.innerHTML = `<div class="fx-bw">${esc(word)}</div>` + (line ? `<div class="fx-bl">${esc(line)}</div>` : '') +
      (stats.length ? `<div class="fx-bs">${stats.map((s) => `<span data-fx="${s[2] || ''}"><b data-v="${s[0]}">${s[0] > 0 ? '+' : '−'}0</b> ${esc(s[1])}</span>`).join('')}</div>` : '');
    el.className = 'fx-band'; void el.offsetWidth; el.className = 'fx-band on ' + kind;
    this.bandNow = { kind, word, line };
    if (stats.length) this.countUp(el, 450, 1100);
    if (secs > 0 && !this.hold) this._bandT = setTimeout(() => { el.classList.add('out'); this._bandT = setTimeout(() => { el.className = 'fx-band'; this.bandNow = null; }, 450); }, secs * 1000);
  }
  countUp(el, delay, dur) {
    const bs = [...el.querySelectorAll('b[data-v]')]; const t0 = performance.now() + delay; let lastTick = 0;
    const step = () => {
      const now = performance.now(), f = Math.max(0, Math.min(1, (now - t0) / dur)), e = 1 - (1 - f) ** 3;
      for (const b of bs) {
        const v = Number(b.dataset.v), dec = Math.min(2, (String(b.dataset.v).split('.')[1] || '').length);
        b.textContent = `${v > 0 ? '+' : '−'}${Math.abs(v * e).toFixed(dec)}`;
      }
      if (f > 0 && f < 1 && now - lastTick > 110) { lastTick = now; try { audio.play('chime_gold', { bus: 'ui', gain: 0.12, rate: 1 + f * 0.4, prio: 1, as: 'fx_count' }); } catch { /* none */ } }
      if (f < 1 && el.isConnected) this._countF = requestAnimationFrame(step);
    };
    this._countF = requestAnimationFrame(step);
  }
  kirti() { try { const D = this.c.uiData && this.c.uiData(); return D ? kirtiOf(D, srcOfGame(this.g)).pct : null; } catch { return null; } }

  // ------------------------------------------------------------ the colour of the moment (over the time of day's grade)
  // fx: { sat, exp, gain: [r, g, b] } factors, null: back to the time's own; eased over a second
  grade(fx, holdS = 0) {
    clearTimeout(this._gradeT);
    this.fx = fx ? { ...fx } : null;
    if (fx && holdS > 0) this._gradeT = setTimeout(() => { this.fx = null; }, holdS * 1000);
  }
  applyGrade(dt) {
    const L = this.c.looks; if (!L || !L.grade) return;
    if (!this.fx && !this.fxNow) return;
    const want = this.fx || { sat: 1, exp: 1, gain: [1, 1, 1] };
    const n = this.fxNow || (this.fxNow = { sat: 1, exp: 1, gain: [1, 1, 1] });
    const k = Math.min(1, dt * 3);
    n.sat += (want.sat - n.sat) * k; n.exp += (want.exp - n.exp) * k; n.gain = n.gain.map((v, i) => v + (want.gain[i] - v) * k);
    if (!this.fx && Math.abs(n.sat - 1) < 0.004 && Math.abs(n.exp - 1) < 0.004) {
      // back at rest: the time of day's own values exactly
      this.fxNow = null; L.setTime(L.time); return;
    }
    // the time's values (setTime wrote them) times the moment's factors
    // (the time may be a mix of two (night.js): what it lacks is the plain value)
    const t = L.time || {}, M = L.mood, g0 = t.grade || {}, msat = M && M.sat != null ? M.sat : 1, mexp = M ? M.exposure ?? 1 : 1;
    const g = { sat: g0.sat ?? 1, gain: Array.isArray(g0.gain) && g0.gain.length === 3 ? g0.gain : [1, 1, 1] };
    const sat = g.sat * msat * n.sat, exp = (t.exposure ?? 1) * mexp * n.exp;
    L.grade.uniforms.get('saturation').value = sat; L.atmos.uniforms.get('exposure').value = exp;
    const gain = L.grade.uniforms.get('gain').value; gain.set(g.gain[0] * n.gain[0], g.gain[1] * n.gain[1], g.gain[2] * n.gain[2]);
    PH.grade0.x = sat; PH.grade3.x = gain.x; PH.grade3.y = gain.y; PH.grade3.z = gain.z;
    if (L.T.phone) L.renderer.toneMappingExposure = exp;
  }

  // ------------------------------------------------------------ a letter while riding: a call
  onLetter(e) {
    const h = this.h; if (!h || !h.mount || !(h.mount.riding || h.mount.driving)) return;
    this.callQ.push(e);          // (tickCall brings it: at once in free play)
  }
  // may a call come up now?  Not in a mission, nor while anybody speaks or a card or a title is up (it lay over the mission's title card)
  callFree(up1 = false) {
    const g = this.g, r = g.runner, H = g.hud, up = (e) => !!e && e.classList.contains('on');
    return !r.busy && !(r.dialogue && r.dialogue.current) && !g.cine && !g.choice && !g.passShown && !g.passResult && !g.failInfo && !g.bigChoice && !up(H.card) && !up(H.chapterBox) && (up1 || !up(H.subBox));          // (up1: one that is up already stays when somebody in the street says a word)
  }
  nextCall() {
    const e = this.callQ.shift(); if (!e) { this.call = null; this.callEl.classList.remove('on'); return; }
    const p = this.h.patra; const rec = p && p.st.got.find((x) => x.id === e.id); if (!rec) { this.nextCall(); return; }
    const L = this.lang(), v = p.view(rec), who = (PW[L] || PW.en)['n_' + v.from] || (PW.en['n_' + v.from]) || v.from;
    const body = String((L === 'hi' ? v.body.hi || v.body.en : v.body.en) || '').replace(/\s*—\s*[^—]*$/, '');
    const pages = pagesOf(body);
    this.call = { id: e.id, who, pages, i: 0, t: 0 }; this.n.call++; this.note('call ' + e.id);
    this.callEl.innerHTML = `<i class="fx-ring">${esc(who.replace(/^(an?|the|your) /i, '').slice(0, 1).toUpperCase())}</i><div><small>${esc(this.w('call_ride'))}</small><b>${esc(who)}</b><p></p></div>`;
    this.callEl.classList.remove('on'); void this.callEl.offsetWidth; this.callEl.classList.add('on');
    try { audio.play('ghanta', { bus: 'ui', gain: 0.35, rate: 1.4, prio: 2, as: 'fx_call' }); audio.play('hoof_dirt', { bus: 'ui', gain: 0.25, prio: 1, as: 'fx_call_hoof' }); } catch { /* none */ }
    this.showPage();
  }
  showPage() { const c = this.call; const p = this.callEl.querySelector('p'); if (c && p) p.textContent = c.pages[c.i] || ''; }
  tickCall(dt) {
    const c = this.call;
    if (!c) {
      if (!this.callQ.length || (this.callWait = Math.max(0, (this.callWait || 0) - dt)) > 0 || !this.callFree()) return;
      const m = this.h && this.h.mount; if (m && (m.riding || m.driving)) { this.nextCall(); return; }
      // (he got off while it waited: a note, as for one who walks; the letters lie in his satchel)
      this.callQ.length = 0; const p = this.h && this.h.patra; if (p && p.lastToast) this.g.hud.toast(p.lastToast, 4); return;
    }
    if (!this.callFree(true)) { this.callQ.unshift({ id: c.id }); this.call = null; this.callEl.classList.remove('on'); this.callWait = 1.5; return; }          // (a mission began: the call waits until it is over)
    c.t += dt;
    const per = Math.max(2.6, 1.2 + 0.3 * (c.pages[c.i] || '').split(/\s+/).length);
    if (c.t < per) return;
    c.t = 0; c.i++;
    if (c.i < c.pages.length) { this.showPage(); return; }
    // heard: read (a letter that names a place sets its way mark), then the next call
    try { const p = this.h.patra; p.read(c.id, true); if (!p.open) p.reading = null; } catch { /* gone */ }
    this.callEl.classList.remove('on'); this.call = null;
    this.callWait = 0.6;
  }

  // ------------------------------------------------------------ side jobs
  onJobStart(e) {
    if (!JOB_KINDS.includes(e.kind)) return;
    this.n.jobStart++; this.note('job ' + e.kind);
    this.bandLater('job', this.w('j_' + e.kind), this.w('jl_' + e.kind) + (e.wager ? ' · ' + this.w('wager', { n: e.wager }) : ''), [], 2.4);
    try { audio.play('dundubhi', { bus: 'ui', gain: 0.6, prio: 2, as: 'fx_job' }); audio.play('dhol_dagga', { bus: 'ui', gain: 0.5, delay: 0.22, prio: 2, as: 'fx_job2' }); } catch { /* none */ }
  }
  onJobEnd(e) {
    if (!JOB_KINDS.includes(e.kind) || e.abandoned) return;
    this.n.jobEnd++; this.note('job end ' + e.kind + (e.won ? ' won' : ' lost'));
    const stats = e.won && e.pay > 0 ? [[Math.round(e.pay * 100) / 100, this.w('nishka'), 'money']] : [];
    this.bandLater(e.won ? 'jobwin' : 'joblose', this.w(e.won ? (e.kind === 'courier' ? 'job_done' : 'job_won') : 'job_lost'), this.w('j_' + e.kind), stats, 2.6);
    if (e.won) { this.grade({ sat: 1.12, exp: 1.04, gain: [1.04, 1, 0.92] }, 2.4); if (CHEER_KINDS.has(e.kind)) this.cheer(); try { if (audio.music) audio.music.sting('victory'); } catch { /* none */ } }
    else try { audio.play('ui_failed', { bus: 'ui', gain: 0.4, prio: 2, as: 'fx_joblose' }); } catch { /* none */ }
  }
  // the people near turn to him and cheer
  cheer() {
    const S = this.c.state, list = this.c.walkers ? this.c.walkers() : []; let k = 0;
    for (const n of list) {
      if (!n.obj || n.away) continue;
      const p = n.obj.position; if (Math.hypot(p.x - S.pos.x, p.z - S.pos.z) > 40) continue;
      n.glancing = true; n.glanceT = 4; k++;
      if (k <= 3) try { audio.play('chatter', { pos: p.clone().setY(p.y + 1.6), gain: 0.9, rate: 1.15 + 0.1 * k, ref: 8, prio: 2, as: 'fx_cheer' }); } catch { /* none */ }
    }
    // the story's people standing near (not foes) look round at him too
    const g = this.g, hero = g.heroF0(), until = performance.now() + 4000;
    for (const n of g.npcs.values()) { if (n.pos && !n.down && !(g.sys && g.sys.isFoe(n)) && Math.hypot(n.pos.x - hero.x, n.pos.z - hero.z) < 40) { n.lookUntil = until; k++; } }
    try { audio.play('ghanta', { bus: 'sfx', gain: 0.3, delay: 0.3, prio: 1, as: 'fx_cheer_bell' }); } catch { /* none */ }
    this.n.cheer++; this.cheered = k; this.note('cheer ' + k);
  }
  // a good deed near the watch: the nearest watchman within 25 m nods
  nodNear() {
    const H = this.g.heat; if (!H || !H.guards || (H.level || 0) > 0 || this.t - this.nodT < 6) return;
    const hero = this.g.heroF0(); let best = null, bd = 25;
    for (const n of H.guards()) { if (!n.pos || n.down || !n.rig) continue; const d = Math.hypot(n.pos.x - hero.x, n.pos.z - hero.z); if (d < bd) { bd = d; best = n; } }
    if (!best) return;
    this.nodT = this.t; this.nods.push({ n: best, t: 0 }); this.n.nod++; this.note('nod ' + best.id);
  }
  tickNods(dt) {
    for (const x of this.nods) {
      x.t += dt;
      const n = x.n, hero = this.g.heroF0();
      const yaw = Math.atan2(hero.x - n.pos.x, hero.z - n.pos.z) - (n.obj ? n.obj.rotation.y : 0);
      const ty = Math.atan2(Math.sin(yaw), Math.cos(yaw));
      const nod = x.t < 2.2 ? Math.sin(Math.min(1, x.t / 1.4) * Math.PI * 2) * 0.28 * (1 - x.t / 2.2) : 0;
      try { turnHead(n.rig, Math.max(-1.1, Math.min(1.1, ty)) * Math.min(1, x.t * 2) * (x.t < 2.6 ? 1 : 0), 0.12 + nod); } catch { /* none */ }
    }
    this.nods = this.nods.filter((x) => x.t < 2.6);
  }

  showStamp() {
    if (this.passShown || this.failShown) return;
    if (this.stampDef && this.stampFar(this.stampDef)) return;
    if (this.stampDef) this.stampWords(this.stampDef);
    this.stampEl.classList.remove('on'); void this.stampEl.offsetWidth; this.stampEl.classList.add('on');
    clearTimeout(this._stampT); if (!this.hold) this._stampT = setTimeout(() => this.stampEl.classList.remove('on'), 4200);
  }
  // he is no longer there: his road was cut, or he rode off while they talked ("Vidura's house, Hastinapura" stood over Varanavata)
  stampFar(def) {
    const g = this.g, loc = def.trigger?.location ?? def.giver?.location, at = loc && g.location && g.location(loc); if (!at) return false;
    const h = g.f0ToKm(g.heroF0()); return Math.hypot(h.x - at.x, h.y - at.y) * 1000 > STAMP_M;
  }
  panelUp() { const S = this.g.sys; return !!(S && (S.board || S.small)); }          // the choice of a way or a small game fills the screen: the stamp lay over its words
  heroCard() { const c = document.querySelector('.hs-card'); return !!c && c.classList.contains('on'); }          // ui/hero_wheel.js card
  // the start card goes by the clock too (game time stood still in some side missions and it stayed into the middle,
  // over the objective: doc 20), and once the first objective is up and it was read for a while
  tickCard(dt) {
    const hud = this.g.hud, on = hud.card.classList.contains('on');
    if (!on) { this.cardT = 0; } else {
      this.cardT = (this.cardT || 0) + dt;
      const slowTest = (this.g.timeScale ?? 1) < 0.5;          // (a test holds it on screen with game.slow)
      if (!slowTest && !this.hold && (this.cardT > 6.5 || (this.cardT > 3 && hud.render.objective && !this.g.cine))) { hud.card.classList.remove('on'); hud.cardLeft = 0; }
    }
    // the hero's own card ("You are Bhanu of Anga ...") has the same corner: the name of the place waits, or gives way
    const who = this.heroCard() || this.panelUp(); if (who && this.stampEl.classList.contains('on')) { this.dropStamp(); this.stampWait = 0.4; this.stampAge = 0; }
    if (this.stampDef && this.stampEl.classList.contains('on') && !this.hold && this.stampFar(this.stampDef)) this.dropStamp();
    if (this.stampWait != null) {
      this.stampAge = (this.stampAge || 0) + dt;
      if (this.stampAge > 20 && !this.hold) { this.stampWait = null; this.stampAge = 0; }          // (the scene was long: too late now)
      else if (this.hold || (!hud.card.classList.contains('on') && !who && !this.talking())) { this.stampWait -= dt; if (this.stampWait <= 0) { this.stampWait = null; this.stampAge = 0; this.showStamp(); } }
    }
    // a side job's band that waited for a talk to end (8 s at the most)
    const q = this.bandQ;
    if (q) { q.age += dt; if (q.age > 8) this.bandQ = null; else if (!this.talking() || this.hold) { this.bandQ = null; this.band(...q.args); } }
  }

  // the shield on his back is laid down while he sits (it filled the camera; int5 phone_sit): hidden while he sits,
  // kneels or lies low, back on his back when he stands
  shieldDown() {
    const h = this.h; if (!h || !h.acts || !h.hero) return;
    const b = h.acts.busy, low = !!b && (b.kind === 'sit' || (b.kind === 'gesture' && b.ground));
    if (low === !!this.shieldHid) return;
    this.shieldHid = low;
    h.hero.obj.traverse((o) => { if (o.name === 'weapon_shield' && !(h.weapons && h.weapons.shieldOn)) o.visible = !low; });
  }

  // ------------------------------------------------------------ every frame (main.js, after the hero's controls)
  update(realDt) {
    this.t += realDt;
    this.tickCard(realDt);
    if (this.slow) { this.slow.t += realDt; if (this.slow.t >= this.slow.dur) this.slow = null; }
    if (this.sweep) { this.sweep.t += realDt; if (this.sweep.t >= SWEEP_S || this.g.cine) this.sweep = null; }
    if (this.barsT > 0) { this.barsT -= realDt; if (this.barsT <= 0 || this.g.cine) { this.barsT = 0; this.bars.classList.remove('on'); } }
    // fainted outside a mission: his strength reaches nothing (hero.js wakes him)
    const h = this.h;
    if (h) {
      const hp = h.hp();
      if (this.hpWas != null && hp < this.hpWas - 0.5) this.shake(Math.min(0.16, 0.05 + (this.hpWas - hp) * 0.012));
      if (hp <= 0 && this.hpWas > 0 && this.g.runner.state !== 'stage' && !(this.g.heat && this.g.heat.busting) && this.playing()) this.onFaint();
      this.hpWas = hp;
    }
    this.tickCall(realDt);
    this.shieldDown();
    if (this.nods.length) this.tickNods(realDt);
    this.applyGrade(realDt);
  }

  // the mission's own big things (huts, tents, walls, carts a mission set down) near him: the follow camera keeps out
  // of them as it does of the town's walls (main.js updateCamera; the camera stood inside a mission's hut: doc 20 #5).
  // Looked for twice a second; only meshes of some size.
  camBlockers() {
    const now = this.t; if (this.blk && now - this.blkT < 0.5) return this.blk;
    this.blkT = now; const out = []; const g = this.g, hero = g.heroF0(); let budget = 400;
    for (const p of g.props.values()) {
      if (!p.obj || !p.pos || Math.hypot(p.pos.x - hero.x, p.pos.z - hero.z) > 30) continue;
      p.obj.traverse((o) => {
        if (!o.isMesh || !o.visible || budget <= 0 || o.isSkinnedMesh) return;
        if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
        const r = o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z);
        if (r > 0.9) { out.push(o); budget--; }
      });
    }
    this.blk = out; return out;
  }

  sweepWay() { return sweepSide(this.g, this.c.camera.position, this.c.state.yaw, (a, b) => this.freeWay(a, b)); }
  // nothing between the hero's head and that place of the camera: no wall, no roof, and no cloth, cart or stall either (those
  // the follow camera looks through or keeps out of: it knows them, the sweep and the step up for the answers did not)
  freeWay(head, to) {
    if (!this.g.lineOfSight(head, to)) return false;
    const w = this.c.world, objs = this.camBlockers().concat((w && w.props && w.props.blockers) || [], w && w.dressBlockers ? w.dressBlockers() : []); if (!objs.length) return true;
    _d.copy(to).sub(head); const len = _d.length(); if (len < 0.3) return true;
    for (const [o, d, far] of [[head, _d.divideScalar(len), len + 0.3], [to, _e.copy(_d).negate(), len - 0.3]]) { _ray.set(o, d); _ray.far = far; if (_ray.intersectObjects(objs, false).length) return false; }          // (from both ends: a cloth has one side)
    return true;
  }

  // ------------------------------------------------------------ the camera (main.js: after the follow camera was placed)
  camera(dt) {
    const cam = this.c.camera, S = this.c.state;
    if (S.view !== 'follow') return;
    // the start: from high and wide down onto him
    if (this.sweep && !this.g.cine) {
      const k = ease(this.sweep.t / SWEEP_S);
      const head = _a.set(S.pos.x, S.pos.y + 1.5, S.pos.z);
      const p0 = sweepFrom(cam.position, head, S.yaw, this.sweep.side, this.c.world, _c);
      // (what the mission itself has put there comes only after its start: then no sweep)
      if (k < 0.9 && !this.freeWay(head, _f.lerpVectors(p0, cam.position, k))) this.sweep = null; else {
      _o.position.copy(p0); _o.lookAt(head); _q0.copy(_o.quaternion);
      _q1.copy(cam.quaternion);
      cam.position.lerpVectors(p0, cam.position, k); cam.quaternion.slerpQuaternions(_q0, _q1, k); }
    }
    // answers on the screen (not a great choice, which has its own close shot): the camera rises and looks down a
    // little, so the hero and the one who asks stand in the upper half, above the answers (doc 20 #14)
    let want = this.g.choice && !this.g.bigChoice && !this.g.cine ? 1 : 0;
    if (want) {          // (no step up into a cloth or under a roof: looked at three times a second)
      if ((this.riseT = (this.riseT || 0) - dt) <= 0) { this.riseT = 0.33; _f.copy(cam.position).add(_e.set(1, 0, 0).applyQuaternion(cam.quaternion).multiplyScalar(0.35)); _f.y += 0.75; this.riseOk = this.freeWay(_a.set(S.pos.x, S.pos.y + 1.5, S.pos.z), _f); }
      if (!this.riseOk) want = 0;
    } else this.riseT = 0;
    this.choiceK = (this.choiceK || 0) + (want - (this.choiceK || 0)) * Math.min(1, dt * 4);
    if (this.choiceK > 0.01) {
      const k = this.choiceK; cam.position.y += 0.75 * k;
      cam.position.add(_b.set(1, 0, 0).applyQuaternion(cam.quaternion).multiplyScalar(0.35 * k));
      cam.rotateX(-0.2 * k);
    }
    // shake: a quick noise on the camera's own right and up, a little roll
    if (this.shakeA > 0.002) {
      this.shakeP += dt * 38;
      const a = this.shakeA, x = (Math.sin(this.shakeP * 1.7) + Math.sin(this.shakeP * 3.1) * 0.5) * a, y = (Math.sin(this.shakeP * 2.3 + 1) + Math.sin(this.shakeP * 4.3) * 0.4) * a * 0.7;
      cam.position.add(_b.set(1, 0, 0).applyQuaternion(cam.quaternion).multiplyScalar(x)).add(_c.set(0, 1, 0).applyQuaternion(cam.quaternion).multiplyScalar(y));
      cam.rotateZ(Math.sin(this.shakeP * 1.3) * a * 0.12);
      this.shakeA *= Math.exp(-dt * 7);
    } else this.shakeA = 0;
  }

  // ------------------------------------------------------------ test hooks (window.__preview.feel)
  testApi() {
    const f = this;
    return {
      state: () => ({ n: { ...f.n }, log: f.log.slice(), slow: f.timeScale(), shake: Math.round(f.shakeA * 1000) / 1000, sweep: !!f.sweep, bars: f.bars.classList.contains('on'), choiceK: Math.round((f.choiceK || 0) * 100) / 100, shotPlans: f.g.shotPlans || 0, plan: f.g.cine && f.g.cine.plan ? f.g.cine.plan.slice(0, 2) : null,
        stamp: f.stampEl.classList.contains('on') ? f.lastStamp : null, lastStamp: f.lastStamp || null, lastBand: f.lastBand || null, band: f.bandNow ? { ...f.bandNow, shown: f.bandEl.classList.contains('on') } : null,
        call: f.call ? { id: f.call.id, who: f.call.who, page: f.call.pages[f.call.i], pages: f.call.pages.length } : null, grade: f.fxNow ? { ...f.fxNow } : null, stats: f.lastStats || null, cheered: f.cheered ?? null }),
      slowmo: (k, s) => f.slowmo(k, s, 'test'), shake: (a) => f.shake(a), faint: () => f.onFaint(), seized: (fine) => f.onSeized({ fine }),
      letter: (e) => f.onLetter(e), jobStart: (e) => f.onJobStart(e), jobEnd: (e) => f.onJobEnd(e), cheer: () => f.cheer(), nod: () => { f.nodT = -99; f.nodNear(); return f.n.nod; },
      band: (kind, word, line, stats, secs) => f.band(kind, word, line, stats || [], secs ?? 3),
      // hold the moments on screen (the bands, the stamp, the screen's card waiting under a band) for a picture
      hold: (on) => { f.hold = !!on; document.body.classList.toggle('fx-hold', !!on); if (!on) { f.band(null); f.stampEl.classList.remove('on'); document.body.classList.remove('fx-passed', 'fx-failed'); } return f.hold; },
    };
  }
}

// a letter's words in pages of about a dozen words
function pagesOf(s) {
  const words = String(s || '').split(/\s+/).filter(Boolean); const out = [];
  let cur = [];
  for (const w of words) { cur.push(w); if (cur.length >= 11 || (/[.!?।]$/.test(w) && cur.length >= 5)) { out.push(cur.join(' ')); cur = []; } }
  if (cur.length) out.push(cur.join(' '));
  return out.length ? out : [''];
}

let cssDone = false;
function css() {
  if (cssDone) return; cssDone = true;
  const s = document.createElement('style'); s.id = 'feel-css';
  s.textContent = `
  #feel-ui { position: fixed; inset: 0; pointer-events: none; z-index: 3; font-family: var(--sans, system-ui, sans-serif); color: #f4ead6; }
  #feel-ui * { pointer-events: none; }
  /* the start's black bars */
  .fx-bars i { position: fixed; left: 0; right: 0; height: 0; background: #000; transition: height 0.55s cubic-bezier(0.3, 0.7, 0.2, 1); }
  .fx-bars i:first-child { top: 0; } .fx-bars i:last-child { bottom: 0; }
  .fx-bars.on i { height: 8vh; }
  /* the place stamp: lower left on a computer, above the stick on a phone */
  .fx-stamp { position: fixed; left: max(24px, 4vw); bottom: 27vh; max-width: 30vw; opacity: 0; transform: translateX(-18px); transition: opacity 0.7s, transform 0.9s cubic-bezier(0.2, 0.8, 0.2, 1); text-shadow: 0 2px 10px rgba(0,0,0,0.85), 0 0 2px #000; }
  .fx-stamp.on { opacity: 1; transform: none; }
  .fx-stamp b { display: block; font: 400 34px/1.05 var(--disp, Georgia, serif); color: #fff6df; letter-spacing: 0.01em; }
  .fx-stamp span { display: block; margin-top: 6px; padding-top: 6px; border-top: 2px solid rgba(240, 194, 74, 0.85); width: fit-content; font: 600 13px/1.2 var(--sans, system-ui); letter-spacing: 0.2em; text-transform: uppercase; color: #f3d08a; }
  html[lang="hi"] .fx-stamp b { font-family: var(--deva, serif); font-weight: 600; } html[lang="hi"] .fx-stamp span { letter-spacing: 0.04em; }
  @media (max-height: 500px) { .fx-stamp { bottom: auto; top: 46vh; left: max(18px, 3vw); max-width: 40vw; } .fx-stamp b { font-size: 24px; } .fx-stamp span { font-size: 11px; margin-top: 4px; padding-top: 4px; } }
  /* the start card's title: revealed (letters close in, out of a blur) */
  body.fx-intro #game-ui .g-card.mc.on h1 { animation: fxtitle 1.3s cubic-bezier(0.2, 0.8, 0.2, 1); }
  body.fx-intro #game-ui .g-card.mc.on small { animation: fxfade 1.1s 0.2s both; }
  @keyframes fxtitle { from { letter-spacing: 0.24em; opacity: 0; filter: blur(6px); } 60% { opacity: 1; } to { letter-spacing: 0.02em; filter: none; } }
  @keyframes fxfade { from { opacity: 0; } to { opacity: 1; } }
  /* a new objective slides in, a gold line runs under it */
  #game-ui .g-objective.fx-in { animation: fxobj 0.7s cubic-bezier(0.2, 0.85, 0.25, 1); position: relative; }
  #game-ui .g-objective.fx-in::after { content: ""; position: absolute; left: 50%; bottom: -3px; height: 2px; width: 0; background: linear-gradient(90deg, transparent, #f0c24a, transparent); transform: translateX(-50%); animation: fxline 1.4s ease-out forwards; }
  @keyframes fxobj { from { opacity: 0; transform: translateY(-14px) scale(1.06); } to { opacity: 1; transform: none; } }
  @keyframes fxline { 0% { width: 0; opacity: 1; } 60% { width: 70%; opacity: 1; } 100% { width: 90%; opacity: 0; } }
  /* the big band: passed, failed, fainted, seized, side jobs */
  .fx-band { position: fixed; left: 0; right: 0; top: 34%; transform: translateY(-50%); padding: 20px 6vw 22px; text-align: center; opacity: 0; visibility: hidden;
             background: linear-gradient(90deg, transparent, rgba(10, 6, 3, 0.82) 18%, rgba(10, 6, 3, 0.82) 82%, transparent); }
  .fx-band.on { visibility: visible; animation: fxband 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) forwards; }
  .fx-band.on.out { animation: fxbandout 0.45s ease-in forwards; }
  @keyframes fxband { from { opacity: 0; transform: translateY(-50%) scaleY(0.4); } to { opacity: 1; transform: translateY(-50%); } }
  @keyframes fxbandout { from { opacity: 1; } to { opacity: 0; transform: translateY(-58%); } }
  .fx-bw { font: 700 58px/1 var(--disp, Georgia, serif); letter-spacing: 0.06em; text-transform: uppercase; color: #f3c25a; text-shadow: 0 3px 16px rgba(0,0,0,0.9);
           background: linear-gradient(100deg, #e0a73c 20%, #fff1c4 45%, #e0a73c 70%) 0 0 / 250% 100%; -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; animation: fxshine 1.6s 0.2s ease-out both; }
  html[lang="hi"] .fx-bw { font-family: var(--deva, serif); letter-spacing: 0.02em; }
  @keyframes fxshine { from { background-position: 100% 0; } to { background-position: 0 0; } }
  .fx-bl { margin-top: 8px; font: 400 22px/1.25 var(--disp, Georgia, serif); color: #fff6e2; text-shadow: 0 2px 8px #000; }
  html[lang="hi"] .fx-bl { font-family: var(--deva, serif); }
  .fx-bs { display: flex; gap: 22px; justify-content: center; margin-top: 12px; font: 500 15px/1 var(--sans, system-ui); color: #d9c9a8; }
  .fx-bs b { font: 700 26px/1 var(--sans, system-ui); color: #fff; font-variant-numeric: tabular-nums; margin-right: 4px; }
  .fx-bs span[data-fx="money"] b { color: #f6d36b; }
  .fx-band.fail .fx-bw, .fx-band.faint .fx-bw, .fx-band.seized .fx-bw, .fx-band.joblose .fx-bw { background-image: linear-gradient(100deg, #e5583b 20%, #ffd3c4 45%, #e5583b 70%); }
  .fx-band.fail, .fx-band.faint, .fx-band.seized, .fx-band.joblose { background: linear-gradient(90deg, transparent, rgba(24, 4, 2, 0.84) 18%, rgba(24, 4, 2, 0.84) 82%, transparent); }
  .fx-band.job .fx-bw { font-size: 46px; background-image: linear-gradient(100deg, #86bdf7 20%, #f4f9ff 45%, #86bdf7 70%); }
  .fx-band.job { top: 24%; }
  @media (max-height: 500px) { .fx-band { top: 30%; padding: 12px 4vw 14px; } .fx-bw { font-size: 38px; } .fx-band.job .fx-bw { font-size: 32px; } .fx-bl { font-size: 17px; margin-top: 5px; } .fx-bs { margin-top: 8px; gap: 16px; } .fx-bs b { font-size: 20px; } }
  /* under a band the screen's own card waits a moment, then comes in */
  body.fx-passed #game-ui .g-screen.pass > * { animation: fxcard 0.5s 2.55s both cubic-bezier(0.2, 0.8, 0.2, 1); }
  body.fx-hold #game-ui .g-screen > * { animation-play-state: paused !important; }
  body.fx-failed #game-ui .g-screen.fail > * { animation: fxcard 0.45s 1.0s both cubic-bezier(0.2, 0.8, 0.2, 1); }
  @keyframes fxcard { from { opacity: 0; transform: translateY(22px); } to { opacity: 1; transform: none; } }
  /* the call: a doota rides beside him */
  .fx-call { position: fixed; left: max(16px, 3vw); top: 30%; display: flex; gap: 12px; align-items: flex-start; width: min(360px, 42vw); padding: 12px 16px 12px 12px; border-radius: 10px;
             background: linear-gradient(90deg, rgba(14, 10, 6, 0.92), rgba(14, 10, 6, 0.78)); border-left: 3px solid #d9a441; box-shadow: 0 10px 30px rgba(0,0,0,0.45);
             opacity: 0; transform: translateX(-30px); transition: opacity 0.45s, transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1); }
  .fx-call.on { opacity: 1; transform: none; }
  .fx-ring { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; font: 600 20px/1 var(--disp, Georgia, serif); font-style: normal; color: #1b1108;
             background: radial-gradient(circle at 35% 30%, #fff0c8, #e0ad4f 60%, #8a5f1c); box-shadow: 0 0 0 2px rgba(20,14,8,0.9), 0 0 0 4px rgba(224,173,79,0.5); animation: fxring 1.2s ease-in-out 2; }
  @keyframes fxring { 0%, 100% { box-shadow: 0 0 0 2px rgba(20,14,8,0.9), 0 0 0 4px rgba(224,173,79,0.5); } 50% { box-shadow: 0 0 0 2px rgba(20,14,8,0.9), 0 0 0 10px rgba(224,173,79,0); } }
  .fx-call small { display: block; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #d9a441; }
  html[lang="hi"] .fx-call small { letter-spacing: 0.02em; font-size: 12px; }
  .fx-call b { display: block; margin-top: 2px; font: 600 17px/1.2 var(--disp, Georgia, serif); color: #fff6df; }
  .fx-call p { margin: 5px 0 0; font-size: 15px; line-height: 1.35; color: #f1e3c4; min-height: 2.7em; }
  /* the big band is up: the result card and the lines under it wait (one lay on the other) */
  body:has(.fx-band.on) .g-jobcard, body:has(.fx-band.on) #game-ui .g-top { opacity: 0; }
  body:has(.fx-call.on) #game-ui .g-feed { opacity: 0; transition: opacity 0.3s; }
  /* (under the score and the objective, which it covered in a race) */
  @media (max-height: 500px) { .fx-call { top: max(98px, 27%); width: min(320px, 46vw); padding: 9px 12px 9px 9px; } .fx-ring { width: 36px; height: 36px; font-size: 16px; } .fx-call b { font-size: 15px; } .fx-call p { font-size: 13px; } }
  /* the short cut to black */
  .fx-black { position: fixed; inset: 0; background: #000; opacity: 0; transition: opacity 0.35s; }
  .fx-black.on { opacity: 1; }
  `;
  document.head.appendChild(s);
}
