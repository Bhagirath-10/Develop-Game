// "Which mission is this, what do I do now, where, how, how far am I?"  One small system for every goal of every mission and for
// the way to the next mission (the owner, 30 December: "I don't know which mission this is, what we need to do, how and where"):
//  - the goal line (src/game/hud.js .g-objective) has the mission's name and the step over it ("The School of Arms · Step 2 of 6")
//    and a "?" at its end; under a new goal one short line says how ("Come close. Tap Talk."), till he has done it twice;
//  - an arrow with the metres points at the goal: over it when it is in the picture, else round the hero, the way to turn;
//  - the card: Do, Where, How in three short lines with a small map.  It comes at a mission's first goal, at "?" (then the view
//    turns to the goal) and by itself when he gets no further for IDLE_S seconds;
//  - the button a goal needs is lit the first two times (glow.js);
//  - a goal that is done says so ("✓ Done") before the next one;
//  - in free roam the same for "Next mission".
// Settings > Guide: Wind and Clues have no arrow (guidance.js); the words and the card are there in every mode.
// Phone-cheap: the arrow is moved each frame, all else ten times a second and only when it changes.
import * as THREE from 'three';
import { say, howOf, stepOf, isDeed, isChasing, sideOf, BUTTON, slots, oneWord } from '../game/goal_say.js';
import { shortObjective } from '../game/subpages.js';
import { oneLine, firstSentence } from '../game/mission_card.js';
import { setPin, onHud } from './label_declutter.js';
import { inputMode, keyCap } from './padmode.js';
import { guidance } from './guidance.js';
import { gpsRoute, gpsRouteOk, gpsRound } from './radar.js';
import { wayPoint } from './way_point.js';
import { tileMaps } from './mappaint.js';
import { mapLand } from './mapland.js';
import { ICON } from './controls.js';
import { glow } from './glow.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; };
const START_M = 80;                       // from here on the next mission's ring is to be seen: 'Stand in the gold ring'
const IDLE_S = 40, CARD_S = 9, START_S = 8, HOW_S = 9, LEARNT = 2, NEAR_M = 6, TURN_S = 0.55;
// the button of a way of doing it, on a keyboard and on a controller; its word and its sign on the touch screen
const KEYS = { talk: ['E', 'Y'], start: ['E', 'Y'], travel: ['E', 'Y'], crouch: ['C', 'R3'], attack: ['X', 'X'], block: ['Q', 'LB'], dodge: ['Space', 'B'], draw: ['Mouse', 'RT'], faster: ['W', 'A'], whistle: ['H', '↑'] };
const SIGN = { talk: 'talk', start: 'mission', travel: 'mission', crouch: 'crouch', attack: 'fists', block: 'block', dodge: 'dodge', draw: 'bow', faster: 'up', whistle: 'whistle' };
const CSS = `
#goal-ui, #goal-card { position: fixed; pointer-events: none; font-family: var(--sans, system-ui, sans-serif); }
#goal-ui { inset: 0; z-index: 2; }
#goal-ui.hi, #goal-card.hi { font-family: "Noto Sans Devanagari", var(--sans, system-ui), sans-serif; }
.gg-pin { position: absolute; left: 0; top: 0; display: none; width: 0; height: 0; will-change: transform; }
.gg-pin.on { display: block; }
.gg-pin i { position: absolute; left: -11px; top: -11px; width: 22px; height: 22px; box-sizing: border-box; background: #ffce4a; border: 2px solid #1b140d; transform: rotate(45deg) scale(0.72); box-shadow: 0 0 0 1.5px rgba(255, 240, 200, 0.85), 0 2px 8px rgba(0, 0, 0, 0.7); }
.gg-pin svg { position: absolute; left: -22px; top: -22px; width: 44px; height: 44px; display: none; overflow: visible; filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.85)); }
.gg-pin.off svg { display: block; } .gg-pin.off i { display: none; }
.gg-pin b { position: absolute; left: 0; top: 13px; transform: translateX(-50%); padding: 1px 7px; border-radius: 9px; background: rgba(14, 11, 8, 0.8); color: #ffe2a0; font: 700 13px/1.35 var(--sans, system-ui); white-space: nowrap; }
.gg-pin b:empty, .gg-pin s:empty { display: none; } .gg-pin s { position: absolute; left: 0; bottom: 14px; transform: translateX(-50%); padding: 0 7px; border-radius: 9px; background: rgba(14, 11, 8, 0.62); color: #f6eedd; font: 500 12px/1.45 var(--sans, system-ui); text-decoration: none; white-space: nowrap; } .gg-pin.off b { top: 20px; } .gg-pin.foe i { background: #ff6a4a; } .gg-pin.foe path { fill: #ff6a4a; }
body.ui-on #goal-ui, body.ui-on #goal-card, body.hc-modal #goal-ui, body.hc-modal #goal-card, body:has(#game-ui.cine) :is(#goal-ui, #goal-card), body:has(.g-screen.on) :is(#goal-ui, #goal-card), body:has(#game-ui .g-choices.on) :is(#goal-ui, #goal-card), body.sg-on #goal-ui { visibility: hidden !important; }
/* the goal line: the mission and the step over it, "?" at its end */
#game-ui .g-objective.gg[data-head]::before { content: attr(data-head); display: block; margin: 0 0 1px; font-size: 11px; font-weight: 700; line-height: 1.25; letter-spacing: 0.04em; color: #e9c987; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#game-ui.hi .g-objective.gg[data-head]::before { font-size: 13px; letter-spacing: 0; }
#game-ui .g-objective.gg:not(:empty), #game-ui .g-next.gg.on { position: relative; padding: 4px 44px 5px 14px; min-height: 26px; }
#game-ui .g-objective.gg .t { font-weight: 600; }
.gg-q { position: absolute; right: 0; top: 50%; width: 44px; height: 44px; margin: -22px 0 0; padding: 0; border: 0; background: none; color: #ffe2a0; pointer-events: auto; cursor: pointer; touch-action: manipulation; }
.gg-q::before { content: "?"; position: absolute; left: 7px; top: 6px; width: 32px; height: 32px; box-sizing: border-box; border-radius: 50%; border: 1.5px solid #e3ad4a; background: rgba(60, 42, 16, 0.92); font: 700 17px/28px var(--sans, system-ui); text-align: center; }
.gg-q.call::before { animation: ggcall 1s ease-in-out infinite; } body.calm .gg-q.call::before { animation: none; background: #e3ad4a; color: #1b140d; }
@keyframes ggcall { 50% { background: #e3ad4a; color: #1b140d; box-shadow: 0 0 0 5px rgba(227, 173, 74, 0.35); } }
#game-ui .g-next.gg.on { display: grid; grid-template-columns: auto minmax(0, auto) auto; column-gap: 8px; align-items: center; justify-content: start; border-radius: var(--hud-r, 8px); background: var(--hud-bg2, rgba(14, 11, 8, 0.78)); }
#game-ui .g-next.gg::before { content: attr(data-head); grid-column: 1 / -1; font-size: 11px; font-weight: 700; line-height: 1.25; letter-spacing: 0.04em; color: #e9c987; text-align: left; } #game-ui.hi .g-next.gg::before { font-size: 13px; letter-spacing: 0; }
#game-ui.cine .g-next.gg.on, body:has(.g-objective.on) #game-ui .g-next.gg.on, body:has(#game-ui .g-chapter.on) #game-ui .g-next.gg.on { display: none; }
body.one-text #game-ui :is(.g-next.gg.on, .gg-how), body:has(.nx:not(.out)) #game-ui :is(.g-next.gg.on, .gg-how), body.one-text .gg-pin, body:has(.nx:not(.out)) .gg-pin, body:has(#game-ui .g-chapter.on) .gg-pin { display: none; }
#game-ui .g-next.gg em { display: none; }
/* how it is done, one line under a new goal; it gives way to the mission's own hint, a warning and the archery panel */
.gg-how { display: none; padding: 4px 12px; border-radius: var(--hud-r, 8px); background: rgba(14, 11, 8, 0.78); color: #f6eedd; font-size: var(--hud-fs, 14px); line-height: 1.45; text-align: center; }
.gg-how.on { display: block; animation: gfade 0.3s; }
#game-ui .g-top:has(> .g-hint.on, > .g-warning.on, > .g-archery.on) > .gg-how, #game-ui .g-top:has(> .g-toast > *) > .gg-how, body:has(.g-jobcard.on) #game-ui .g-top > .gg-how { display: none; }
.gg-k { display: inline-flex; align-items: center; gap: 4px; vertical-align: -3px; padding: 0 7px 0 5px; margin: 0 1px; height: 20px; border-radius: 10px; background: #e3ad4a; color: #1b140d; font-weight: 700; font-size: 0.94em; line-height: 20px; white-space: nowrap; }
.gg-k svg { width: 15px !important; height: 15px !important; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
/* the goal is done */
/* (over the start of a scene too: most parts end with one; the next goal waits behind it) */
.gg-done { position: fixed; z-index: 5; left: 50%; top: var(--top-t, 10px); transform: translateX(-50%); max-width: 60vw; pointer-events: none; font-family: var(--sans, system-ui), "Noto Sans Devanagari", sans-serif; box-shadow: 0 3px 14px rgba(0, 0, 0, 0.5); display: none; align-items: center; gap: 8px; padding: 4px 14px 5px 8px; border-radius: var(--hud-r, 8px); background: rgba(22, 66, 30, 0.92); color: #eaffe6; font-weight: 700; font-size: var(--hud-fs-l, 15px); line-height: 1.3; }
.gg-done.on { display: flex; animation: gfade 0.2s; } body.ui-on .gg-done, body.sg-on .gg-done, body.fx-passed .gg-done { visibility: hidden; } body:has(.gg-done.on) #game-ui .g-top > :is(.g-objective, .g-next, .gg-how, .g-hint) { opacity: 0 !important; } .gg-done svg { width: 20px; height: 20px; flex: none; fill: none; stroke: #9cf08e; stroke-width: 3.4; stroke-linecap: round; stroke-linejoin: round; }
.gg-done span { font-weight: 400; color: #cfe8c9; }
/* the card */
#goal-card { z-index: 5; left: 50%; top: max(10px, var(--safe-t, 0px)); transform: translateX(-50%); display: none; box-sizing: border-box; width: min(560px, 74vw); padding: 11px 12px 11px 16px; gap: 14px; align-items: center; background: rgba(14, 10, 6, 0.93); border: 1px solid rgba(227, 173, 74, 0.65); border-radius: 12px; box-shadow: 0 14px 44px rgba(0, 0, 0, 0.6); color: #f6eedd; pointer-events: auto; cursor: pointer; }
#goal-card.on { display: flex; animation: gfade 0.22s; }
#goal-card .txt { flex: 1 1 auto; min-width: 0; }
#goal-card small { display: block; font-size: 11px; font-weight: 700; line-height: 1.3; letter-spacing: 0.05em; color: #e9c987; }
#goal-card h2 { margin: 1px 0 5px; font: 600 19px/1.2 var(--sans, system-ui); color: #fff; }
#goal-card.hi h2, #goal-card.hi p { font-family: inherit; } #goal-card.hi small { font-size: 12.5px; letter-spacing: 0; }
#goal-card p { display: flex; gap: 9px; margin: 4px 0 0; font-size: 15px; line-height: 1.38; }
#goal-card p > u { flex: 0 0 52px; text-decoration: none; font-size: 12px; font-weight: 700; line-height: 1.72; color: #e3ad4a; }
#goal-card p.why { margin: -2px 0 6px; font-size: 14px; color: #d9c9a4; } #goal-card p.why:empty { display: none; }
#goal-card p.do span { font-weight: 700; color: #fff; }
#goal-card canvas { flex: none; width: 118px; height: 118px; border-radius: 10px; border: 1px solid rgba(227, 173, 74, 0.5); background: #9c8d62; }
#goal-card .x { position: absolute; right: -10px; top: -10px; width: 30px; height: 30px; border-radius: 50%; border: 1px solid #e3ad4a; background: #1b140d; color: #ffe2a0; font: 700 18px/27px system-ui; text-align: center; }
body:has(#goal-card.on) :is(#hero-ui .hc-btn.ico, #hero-ui .pt-tbtn, #game-ui .g-top, #game-ui .g-feed, #labels, .gg-pin:not(.off)) { opacity: 0 !important; pointer-events: none; }
@media (min-height: 501px) { #goal-card { top: 18px; padding: 16px 18px 16px 22px; } #goal-card h2 { font-size: 23px; } #goal-card p { font-size: 17px; } #goal-card p > u { flex-basis: 60px; font-size: 13px; } #goal-card canvas { width: 150px; height: 150px; } }
body:has(#goal-card.on) :is(#hero-ui .hc-wpn, .g-dharma) { opacity: 0 !important; transition: none !important; }
@media (max-width: 840px) { body:has(#goal-card.on) #minimap { opacity: 0 !important; transition: none !important; } }          /* (the card has its own map; it lay half over the round one) */
@media (max-width: 760px) { #goal-card { width: calc(100vw - 134px); } #goal-card canvas { width: 96px; height: 96px; } #goal-card p { font-size: 14px; } }
`;
const ARROW = '<svg viewBox="-22 -22 44 44" aria-hidden="true"><path d="M0 -17 L13 9 L0 3 L-13 9 Z" fill="#ffce4a" stroke="#1b140d" stroke-width="2.4" stroke-linejoin="round"/></svg>';
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l5 5L20 6"/></svg>';
const BESIDE = 74, ASTRIDE = 96;          // (px beside the middle of the screen: the hero's own room; his and his horse's)
const _v = new THREE.Vector3(), _d = new THREE.Vector3();
const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
// a long place name without its city (he is in it): the line "where" stays one line
const shortPlace = (t) => (t && t.length > 24 ? t.replace(/ of (Hastinapura|Indraprastha|Kampilya|Dvaraka|Upaplavya)$/, '').replace(/^(हस्तिनापुर|इंद्रप्रस्थ|कांपिल्य|द्वारका|उपप्लव्य) (का|की|के) /, '') : t);
export const metresText = (m, hud) => (m == null ? '' : m >= 1000 ? `${(m / 1000).toFixed(1)}\u00a0${hud.t('km')}` : `${Math.round(m)}\u00a0${hud.t('m')}`);

export class GoalCard {
  constructor(g, h) {
    this.g = g; this.h = h; this.t = 0; this.acc = 1; this.idle = 0; this.key = null; this.keep = null; this.briefed = null; this.shown = null; this.turn = null; this.pin = null; this.offered = new Set(); this.log = [];
    if (!document.getElementById('goal-css')) { const s = el('style', null, document.head); s.id = 'goal-css'; s.textContent = CSS; }
    this.root = el('div', null, document.body); this.root.id = 'goal-ui';
    this.pinEl = el('div', 'gg-pin', this.root); this.pinEl.innerHTML = `<i></i>${ARROW}<b></b><s></s>`; this.arrow = this.pinEl.querySelector('svg'); this.pinM = this.pinEl.querySelector('b'); this.pinN = this.pinEl.querySelector('s');
    this.card = el('div', null, document.body); this.card.id = 'goal-card'; this.card.dataset.ui = 'goal_card';
    this.card.addEventListener('click', () => this.close());
    const top = g.hud.top; this.how = el('div', 'gg-how'); this.done = el('div', 'gg-done'); g.hud.objBox.after(this.how); document.body.appendChild(this.done);
    top.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.gg-q')) { e.stopPropagation(); this.ask(); } });
    const b = g.bus;
    b.on('ObjectiveCompleted', (e) => this.onDone(e)); b.on('MissionStarted', () => { this.did('start'); this.briefed = null; this.keep = null; this.close(); }); b.on('MissionRetry', () => { this.idle = 0; });
    b.on('MissionFailed', () => this.close()); b.on('MissionEnded', () => { this.close(); this.keep = null; });
    b.on('DialogueLine', (e) => this.speaks(e)); b.on('TalkedTo', () => this.did('talk')); b.on('NpcDown', () => this.did('attack'));
  }
  lang() { return this.g.hud.lang === 'hi' ? 'hi' : 'en'; }
  w(k, o) { return say(this.lang(), k, o); }

  // ---------------------------------------------------------------- what is asked of him now
  // the goal whose words are on the screen: { o, def } of a mission; { job } of work; { next, def } in free roam; or null
  now() {
    const g = this.g, r = g.runner, hud = g.hud;
    if (g.coldOpen || g.endingRunning || g.cine || g.failInfo || g.passShown) return null;
    if (hud.render.objective) {
      if (hud.objId === 'job' || !r.ctx || r.state !== 'stage') return { kind: 'job', key: 'job:' + hud.render.objective, text: hud.render.objective, title: g.jobs && g.jobs.run ? this.jobName() : '' };
      const act = r.tracker.active, o = act.find((x) => x.def.id === hud.objId) || act.find((x) => x.state === 'active' && !x.def.optional) || act.find((x) => x.state === 'active'); if (!o) return null;
      return { kind: 'goal', key: r.ctx.def.id + ':' + o.def.id, o, d: o.def, def: r.ctx.def, text: hud.render.objective, title: g.text(r.ctx.def.title) };
    }
    const cam = g.campaign; if (!cam || r.busy || !hud.nextBox.classList.contains('on')) return null;
    const mk = g.ownMark && g.ownMark(); if (mk) return { kind: 'mark', key: `mark:${mk.x.toFixed(3)}:${mk.y.toFixed(3)}`, mk, text: this.w('go_mark'), title: mk.title || this.w('own_mark') };          // (a job of the board, a place of the map: his own mark goes before the story)
    const nx = cam.next(), def = nx && cam.defs.get(nx.id); return def ? { kind: 'next', key: 'next:' + nx.id, def, nx, text: this.w('go_start'), title: g.text(def.title) } : null;
  }
  jobName() { const J = this.g.jobs, r = J && J.run; return r && r.kind && J.w ? J.w(r.kind) : ''; }
  // who the goal is about, as an entity of the mission near him (one to follow, lead, defend or fight), or null
  who(d) {
    const g = this.g, c = g.runner.ctx, t = d && (typeof (d.params || {}).chase === 'string' ? d.params.chase : d.target); if (!c || typeof t !== 'string' || /^(item|loc)_/.test(t)) return null;
    const me = g.heroF0(); let best = null, bd = 1e9; for (const x of g.sys.entities(t)) { if (!x || !x.pos || x.gone || x.down || x.dead) continue; const m = Math.hypot(x.pos.x - me.x, x.pos.z - me.z); if (m < bd) { bd = m; best = x; } }
    return best;
  }
  // is this blip the one the arrow stands for (then the gem in the world rests), and does the arrow say its place's name
  marks(b) { const n = this.n; if (!this.pin || !n) return false; if (n.kind === 'mark') return b.kind === 'waypoint'; return n.kind === 'next' ? b.kind === 'giver' && b.missionId === n.nx.id : b === this.g.hud.metresOf(); }
  names(b) { return !!this.pin && this.pin.seen && !!this.pinN.textContent && this.marks(b); }
  // where it is: { p: frame 0, m, name, foe, high } or null (it is here, all round him)
  place(n) {
    const g = this.g, me = g.heroF0(), out = (p, o) => ({ p, m: Math.hypot(p.x - me.x, p.z - me.z), ...o }), loc = (id) => { const l = id && g.locs.get(id); return l && l.name ? (this.lang() === 'hi' ? l.name.hi || l.name.en : l.name.en) : ''; };
    if (n.kind === 'mark') return out(g.onGround(g.kmToF0(n.mk)), { name: n.mk.title || '', r: 3 });
    if (n.kind === 'next') { const id = n.def.trigger?.location ?? n.def.giver?.location, km = g.location(id); return km ? out(g.onGround(g.kmToF0(km)), { name: loc(id), r: 3 }) : null; }
    const b = g.sys && g.sys.waitsForCut(g.hud.objId) ? null : g.hud.metresOf(), km = b && (g.blipPos(b) || b.pos), d = n.d, type = d && d.type;
    const x = d && /^(follow|escort|defeat|defend|survive|drive_chariot|talk_to)$/.test(type) ? this.who(d) : null;
    // one to follow, or one he leads who is far behind: the way goes to him first, then to the place
    if (x && x.pos && (type === 'follow' || (type === 'escort' && Math.hypot(x.pos.x - me.x, x.pos.z - me.z) > 25) || (!km && type !== 'defend'))) return out(x.pos, { name: g.hud.name(x.npcId || d.target), high: (x.height || 1.8) + 0.7, foe: type === 'defeat' });
    if (km) { const v = g.onGround(g.kmToF0(km)), f = b.follow && g.npcs.get(b.follow); return out(v, { name: loc(b.location) || (f ? g.hud.name(f.npcId) : '') || (type === 'talk_to' ? g.hud.name(d.target) : ''), r: b.radius || 0, high: b.follow ? (f && f.height || 1.8) + 0.7 : 0 }); }
    if (type === 'defeat' || type === 'defend' || type === 'survive') { let f = null, bd = 1e9; for (const y of g.sys.foes()) { if (y.down || y.dead || y.gone || !y.pos) continue; const m = Math.hypot(y.pos.x - me.x, y.pos.z - me.z); if (m < bd) { bd = m; f = y; } } if (f) return out(f.pos, { name: g.hud.name(f.npcId || ''), high: (f.height || 1.8) + 0.7, foe: true }); }
    return x && x.pos ? out(x.pos, { name: g.hud.name(x.npcId || d.target), high: (x.height || 1.8) + 0.7 }) : null;
  }
  // the round thing at his thumb says it itself, beside it (wait_hands.js, set_pieces.js Grip): not a second time under the goal
  byThumb(k) { const H = this.g.cues && this.g.cues.hands; return (/^hands_/.test(k) && !!(H && H.shown)) || (k === 'haul' && !!document.querySelector('.g-grip.on')); }
  // the way it is done, a key of goal_say.js
  way(n, at) {
    const g = this.g, h = this.h, mt = h.mount, tr = g.travelNow && n.kind === 'next' && g.hud.lastPrompt && g.hud.lastPrompt.startsWith(g.hud.t('travel'));
    const s = { m: at ? at.m : null, riding: !!mt.riding, seat: !!(mt.riding || mt.driving), driving: !!mt.driving || !!(g.sys && g.sys.vehicle), horse: !!mt.horse || !!g.flags.get('ch01.horse_taken'), bow: h.weapons.current === 'bow', open: !!(g.sys && g.sys.mg && !g.sys.mgHidden), fight: h.melee.foes().length > 0, alarm: !!(n.d && g.sys && g.sys.fights && (g.sys.fights.on.get(n.d.id) || {}).alarm) };
    const there = s.driving ? 'drive_to' : s.riding ? 'ride_to' : s.m > 220 && s.horse ? 'ride' : 'walk';          // (how he gets to a place)
    if (n.kind === 'next') return tr ? 'travel' : s.m > START_M ? there : 'start';          // (the ring and its button are words for when he sees it)
    if (n.kind === 'mark') return there;
    if (n.kind === 'job') return at ? (there === 'ride' ? 'walk' : there) : null;
    return howOf(n.d, s);
  }
  keyWord(k) {
    const g = this.g, h = this.h; if (k === 'start' || k === 'travel') return g.hud.t(k);
    if (k === 'talk') { const p = g.hud.lastPrompt, v = p && !/^(Start|शुरू)/.test(p) && p.split(/[:·]/)[0].trim(); return v && (g.nearestTalkable() || (g.heroes && g.heroes.switchWanted())) ? v : g.hud.t('talk'); }
    if (k === 'draw' && g.arch) return this.lang() === 'hi' ? 'खींचें' : 'Draw'; return h.w(k);
  }
  // a line of goal_say.js with its buttons drawn as they look on the screen
  line(k, n) {
    if (!k) return ''; const d = n.d, who = d && /\{who\}/.test(say('en', k)) ? this.g.hud.name(typeof (d.params || {}).chase === 'string' ? d.params.chase : d.target) || this.w(/cart|chariot|column|caravan|cow|herd|ponies|elephants|famil|girls|train|horses/.test(d.target || '') ? 'them' : 'him') : ''; let s = esc(this.w(k));
    if (inputMode() !== 'touch') { s = s.replace(/\bTap\b/g, 'Press').replace(/\btap\b/g, 'press').replace('Slide to aim', 'Move to aim'); if (inputMode() === 'kb') s = s.replace('the stick', 'A and D').replace('छड़ी से', 'A और D से'); }
    for (const x of slots(s)) s = s.replace(`{${x}}`, x === 'who' ? esc(who) : inputMode() === 'touch' ? `<b class="gg-k"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[SIGN[x]] || ''}</svg>${esc(this.keyWord(x))}</b>` : keyCap(...(KEYS[x] || ['E', 'Y'])));
    return oneWord(s.replace(/<\/b>[.।]$/, '</b>'));
  }
  // which way he has to turn, from where the camera looks: radians, right is plus
  rel(p) { const c = this.h.camera; c.getWorldDirection(_d); const s = this.g.sceneOf(p), e = this.h.state.pos, a = Math.atan2(s.x - e.x, s.z - e.z), b = Math.atan2(_d.x, _d.z); return -wrap(a - b); }
  metres(at) { const g = this.g, n = this.n; return (n && n.d && g.roadTo && at.m > 30 && g.roadTo(g.f0ToKm(g.heroF0()), g.f0ToKm(at.p), n.d)) || at.m; }
  whereText(at, n = this.n) {
    const d = n && n.d; if (!at && d && /^(go_to|talk_to|collect|deliver|defeat|follow|escort|reach_unseen)$/.test(d.type)) { const l = d.location && this.g.locs.get(d.location); return [l && l.name ? l.name[this.lang()] || l.name.en : '', this.w('seek')].filter(Boolean).join(' · '); }          // (it has no mark, or it is not there yet: he looks)
    return !at || at.m < 5 ? [at && at.name, this.w('here')].filter(Boolean).join(' · ') : [shortPlace(at.name), guidance() === 'clues' ? '' : metresText(this.metres(at), this.g.hud), this.w(sideOf(this.rel(this.aim(at))))].filter(Boolean).join(' · ');
  }
  // where he has to turn: along the gold line of the map while the goal is far off, else to the goal itself (the arrow showed the stables of
  // Hastinapura through its wall, to the right, and the road ran straight on to the gate)
  aim(at) {
    const g = this.g, L = !at.foe && at.m > 2 && gpsRouteOk() && (at.m > 60 || gpsRound(g.hub.world.playerPosition(), g.f0ToKm(at.p), at.m)) && gpsRoute(); if (!L || L.length < 3) return at.p; const e = g.f0ToKm(at.p), me = g.heroF0(), pts = L.map((q) => g.kmToF0(q)), z = L[L.length - 1]; if (Math.hypot(z.x - e.x, z.y - e.y) > 0.03) return at.p;
    const q = wayPoint(me, pts, at.m > 60 ? 28 : 4);          // (near: round the corner of the house, to its door)
    return q ? new THREE.Vector3(q.x, me.y, q.z) : at.p;          // (a point of the world, as at.p is)
  }
  step(n) { if (n.kind !== 'goal') return null; const c = this.g.runner.ctx; return (this.keep = stepOf(n.def, c.stagesReached, c.stageId, this.keep)); }
  chapterText(def) { return def && def.chapter != null ? this.w('chapter', { n: def.chapter }) : this.w('side'); }
  // everything in words, for the card, the pause menu and the tests
  tell() {
    const n = this.now(); if (!n) return null; const at = this.place(n), k = this.way(n, at), st = this.step(n);
    return { kind: n.kind, key: n.key, title: n.title, chapter: n.kind === 'job' ? this.w('job') : n.kind === 'mark' ? this.w('marked') : this.chapterText(n.def), step: st, stepText: st && st.of > 1 ? this.w('step', { n: st.n, of: st.of }) : '', do: n.kind !== 'goal' ? n.text : shortObjective(n.text), note: this.g.hud.objNote || '', where: this.whereText(at, n), how: k, howHtml: this.line(k, n), at: at && { m: Math.round(at.m), name: at.name || '', foe: !!at.foe } };
  }

  // the pause menu's page of it: the mission, the step, Do, Where, How
  pauseHtml() {
    const s = this.tell(); if (!s) return ''; const row = (k, v, ui) => (v ? `<div class="pz-row"><span>${esc(this.w(k))}</span><b data-ui="${ui}">${v}</b></div>` : '');
    return `<div class="pz-goal" data-ui="pause_goal"><small>${esc([s.kind === 'next' ? this.w('next') : s.chapter, s.kind === 'next' ? s.chapter : s.stepText].filter(Boolean).join(' · '))}</small><b data-ui="${s.kind === 'next' ? 'pause_next' : 'pause_mission'}">${esc(s.title)}</b>` +
      `${row('do', esc(s.do) + (s.note ? ` · ${esc(s.note)}` : ''), 'pause_do')}${row('where', esc(s.where), 'pause_where')}${row('how', s.howHtml && `<em>${s.howHtml}</em>`, 'pause_how')}</div>`;
  }

  // ---------------------------------------------------------------- the card
  foeNear() { const e = this.g.heroF0(); return [...this.g.sys.foes()].some((x) => x.pos && !x.down && !x.dead && !x.gone && Math.hypot(x.pos.x - e.x, x.pos.z - e.z) < 12); }
  ask() { if (this.card.classList.contains('on')) { this.close(); return; } this.open('ask'); this.look(); }
  open(why) {
    const s = this.tell(); if (!s) return false; const c = this.card; this.shown = { why, key: s.key, left: why === 'start' ? START_S : CARD_S }; this.log.push(`${why} ${s.key}`); if (this.log.length > 40) this.log.shift();
    c.innerHTML = `<div class="txt"><small></small><h2></h2><p class="why"></p><p class="do"><u></u><span></span></p><p class="wh"><u></u><span></span></p><p class="hw"><u></u><span></span></p></div><canvas width="300" height="300"></canvas><div class="x">×</div>`;
    if (why === 'start') { const d = this.g.runner.ctx && this.g.runner.ctx.def, l = d && d.summary ? oneLine(d, (t) => this.g.text(t)) : ''; if (l && l !== s.do) c.querySelector('.why').textContent = l; }          // (why: the story in one line)
    this.fill(s); c.classList.add('on'); this.idle = 0;
    // on a low screen it stays above the buttons: the story's line gets shorter, then goes (it is on the start card and in the Journey)
    const y = c.querySelector('.why'), low = () => { if (innerHeight >= 500) return false; const r = c.getBoundingClientRect(); let m = innerHeight * 0.5; for (const b of document.querySelectorAll('#hero-ui .hc-btn.on')) { const q = b.getBoundingClientRect(); if (q.width && q.top > innerHeight * 0.35 && q.left < r.right && q.right > r.left && q.top - 2 < m) m = q.top - 2; } return r.bottom > m; }; if (y.textContent && low()) { y.textContent = firstSentence(y.textContent) || ''; if (low()) y.textContent = ''; }
    return true;
  }
  fill(s) {
    const c = this.card, put = (q, html) => { const e = c.querySelector(q); if (e && e._h !== html) { e._h = html; e.innerHTML = html; } }; c.classList.toggle('hi', this.lang() === 'hi');
    put('small', esc([s.kind === 'next' ? this.w('next') : s.chapter, s.kind === 'next' ? s.chapter : s.stepText].filter(Boolean).join(' · '))); put('h2', esc(s.title));
    put('.do u', esc(this.w('do'))); put('.do span', esc(s.do) + (s.note ? ` · ${esc(s.note)}` : '')); put('.wh u', esc(this.w('where'))); put('.wh span', esc(s.where)); put('.hw u', esc(this.w('how'))); put('.hw span', s.howHtml); c.querySelector('.hw').style.display = s.howHtml ? '' : 'none';
    this.map(c.querySelector('canvas'));
  }
  close() { if (!this.shown) return; this.shown = null; this.card.classList.remove('on'); this.keyT = this.t; }          // (the line under the goal says how from now on)
  // a small map, north up: he, the goal and the way there
  map(cv) {
    const g = this.g, n = this.now(), at = n && this.place(n), W = cv.width, ok = at && at.m > 8 && guidance() !== 'clues'; cv.style.display = ok ? '' : 'none'; if (!ok) return;          // (Clues: he looks for it himself)
    const x = cv.getContext('2d'), a = g.f0ToKm(g.heroF0()), b = g.f0ToKm(at.p), span = Math.max(0.12, Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) * 1.45), mx = (a.x + b.x) / 2 * 1000, my = (a.y + b.y) / 2 * 1000, k = W / (span * 1000), S = (p) => [W / 2 + (p.x * 1000 - mx) * k, W / 2 - (p.y * 1000 - my) * k];
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#9c8d62'; x.fillRect(0, 0, W, W); x.save(); x.translate(W / 2, W / 2); x.scale(k, k);
    try { const ml = mapLand(), tm = tileMaps(); if (ml) ml.drawRadar(x, mx, my, span * 1000 * 0.75); if (tm) for (const e of g.world.tiles.values()) { const im = tm.get(e.tile.id); if (im) x.drawImage(im, e.tile.x * 1000 - mx, -((e.tile.y + 1) * 1000 - my), 1000, 1000); } } catch { /* no map of this land yet: the plain ground */ }
    x.restore(); x.fillStyle = 'rgba(20, 14, 8, 0.16)'; x.fillRect(0, 0, W, W);
    const rt = guidance() === 'path' && gpsRoute(), ln = rt && rt.length > 1 && Math.hypot(rt[rt.length - 1].x - b.x, rt[rt.length - 1].y - b.y) < 0.06 ? rt : [a, b];
    x.lineJoin = x.lineCap = 'round'; if (ln.length === 2) x.setLineDash([12, 12]); for (const [c, w] of [['rgba(27,20,13,0.8)', 12], ['#f2c14e', 7]]) { x.beginPath(); ln.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...S(p))); x.strokeStyle = c; x.lineWidth = w; x.stroke(); } x.setLineDash([]);
    const [gx, gy] = S(b); x.save(); x.translate(gx, gy); x.rotate(Math.PI / 4); x.fillStyle = at.foe ? '#ff6a4a' : '#ffce4a'; x.strokeStyle = '#1b140d'; x.lineWidth = 5; x.beginPath(); x.rect(-13, -13, 26, 26); x.stroke(); x.fill(); x.restore();
    const [hx, hy] = S(a); x.save(); x.translate(hx, hy); x.rotate(Math.PI - this.h.state.camYaw); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, -20); x.lineTo(14, 15); x.lineTo(0, 7); x.lineTo(-14, 15); x.closePath(); x.stroke(); x.fill(); x.restore();
  }
  // a new goal lies behind his back: the view turns to it once, while he still stands; and to him whom he follows as often as he
  // walks out of the picture ("Hold the cord. Follow Drona": Drona went off to the left, and nobody saw him go).  His own look round
  // comes first, and a fight too
  face(n) {
    const g = this.g, h = this.h, s = h.state, lead = n.d.type === 'follow' && !n.d.minigame, m = h.mount; if ((this.faced && !lead) || this.turn || g.cine || g.choice || g.camOverride || g.aiming || g.sys.inDark || guidance() === 'clues') return;
    if (this.t - this.keyT > 6 && !lead) { this.faced = true; return; } if ((s.speed || 0) > 0.1 || s.view !== 'follow' || h.view.lookT < 1.2 || (g.sys.mg && !g.sys.mgHidden) || (this.foeNear() && n.d.type !== 'defeat')) return;
    // on a cart or a horse that stands: to where it looks (he began the drive home with the oxen's faces before him)
    if (m.riding || m.driving) { const b = m.driving ? m.chariot : m.horse, d = b && wrap(b.yaw - s.camYaw); if (this.faced || !b || Math.abs(b.speed || 0) > 0.3) return; this.faced = true; if (Math.abs(d) > 0.6) this.turn = { t: 0, from: s.camYaw, d }; return; }
    const at = this.at; if (!at) return; this.faced = true; if (at.m > 3 && Math.abs(this.rel(this.aim(at))) > (lead ? 0.75 : 0.95)) this.look();
  }
  // somebody speaks to him from behind his back while he stands (Purochana made his offer, and the player looked at a red wall): the view turns to
  // him, once for a talk
  speaks(e) {
    const g = this.g, s = this.h.state, m = this.h.mount; if (!e || e.conversation === this.heard || this.turn || g.cine || g.choice || g.camOverride || g.aiming || guidance() === 'clues' || !/^npc_/.test(e.speaker || '')) return;
    if (m.riding || m.driving || (s.speed || 0) > 0.1 || s.view !== 'follow' || this.h.view.lookT < 1.2 || this.foeNear()) return; const n = g.npcByMission(e.speaker); if (!n || n.gone || n.dead) return;
    const p = g.sceneOf(n.pos), x = p.x - s.pos.x, z = p.z - s.pos.z, d = Math.hypot(x, z), by = wrap(Math.atan2(x, z) - s.camYaw); if (d < 0.5 || d > 14) return; this.heard = e.conversation; if (Math.abs(by) > 0.8) this.turn = { t: 0, from: s.camYaw, d: by };
  }
  // the view turns to the goal
  look() { const n = this.now(), at = n && this.place(n); if (!at || at.m < 2) return false; const s = this.h.state, p = this.g.sceneOf(this.aim(at)), to = Math.atan2(p.x - s.pos.x, p.z - s.pos.z); this.turn = { t: 0, from: s.camYaw, d: wrap(to - s.camYaw) }; return true; }

  // ---------------------------------------------------------------- it is done; it was learnt
  onDone(e) {
    const g = this.g, c = g.runner.ctx, d = c && (c.stage.objectives || []).find((o) => o.id === e.objectiveId); if (!d || !isDeed(d) || d.optional || !d.hud) return;
    const was = shortObjective(g.text(d.hud)); this.done.innerHTML = `${TICK}${esc(this.w('done'))}<span>${was.length > 34 ? '' : esc(was)}</span>`; this.done.classList.add('on'); clearTimeout(this.doneT); this.doneT = setTimeout(() => this.done.classList.remove('on'), 1900); this.dones = (this.dones || 0) + 1;
    if (this.shown) this.close();
  }
  flag(b) { return 'guide.did_' + b; }
  did(b) { const f = this.g.flags, k = this.flag(b), n = Number(f.get(k)) || 0; if (n < LEARNT) f.set(k, n + 1); }
  learnt(b) { return (Number(this.g.flags.get(this.flag(b))) || 0) >= LEARNT; }

  // ---------------------------------------------------------------- every frame
  update(dt) {
    this.t += dt; const T = this.turn, s = this.h.state;
    if (T) { T.t += dt; const k = Math.min(1, T.t / TURN_S), e = k * k * (3 - 2 * k); s.camYaw = T.from + T.d * e; if (k >= 1) this.turn = null; }
    this.acc += dt; if (this.acc >= 0.1) { this.slow(this.acc); this.acc = 0; }
    this.point();
  }
  slow(dt) {
    const g = this.g, hud = g.hud, n = this.n = this.now(), hi = this.lang() === 'hi'; this.root.classList.toggle('hi', hi);
    this.at = n ? this.place(n) : null; this.to = this.at && this.aim(this.at);
    for (const b of [hud.objBox, hud.nextBox]) if (b.classList.contains('on') !== b.classList.contains('gg')) b.classList.toggle('gg', b.classList.contains('on'));
    if (!n) { this.how.classList.remove('on'); this.close(); this.key = null; return; }
    const k = this.k = this.way(n, this.at), st = this.step(n), head = n.kind === 'next' || n.kind === 'mark' ? '' : [n.title, st && st.of > 1 ? this.w('step', { n: st.n, of: st.of }) : ''].filter(Boolean).join(' · ');
    if (head) { if (hud.objBox.dataset.head !== head) hud.objBox.dataset.head = head; } else delete hud.objBox.dataset.head;
    if (n.kind === 'next' || n.kind === 'mark') { const t = n.kind === 'mark' ? this.w('marked') : [this.w('next'), this.chapterText(n.def)].join(' · '); if (hud.nextBox.dataset.head !== t) hud.nextBox.dataset.head = t; }
    if (n.key !== this.key) { this.key = n.key; this.keyT = this.t; this.idle = 0; this.faced = false; this.best = null; this.said = null; if (this.shown && this.shown.why !== 'start') this.close(); }
    const road = document.body.classList.contains('view-clear'), talk = !!(g.runner.dialogue && g.runner.dialogue.current), deed = n.kind !== 'goal' || isDeed(n.d);
    // the mission's first goal: the card, once the start card is gone and they have done speaking
    // (not while he drives or fights: it lay over the road, over the man who strikes at him; it comes when he stops, and one that is up goes as he starts, but for one he asked for)
    if (road && this.shown && this.shown.why !== 'ask' && this.shown.left > 1.2) this.shown.left = 1.2;
    // (one card after the other: "You are Bhanu" lay over this one as the race began)
    const who = !!document.querySelector('.hs-card.on'); if (who && this.shown) { if (this.shown.why === 'start') this.briefed = null; this.close(); }
    // (a foe at arm's length: it waits for the next quiet goal)
    if (n.kind === 'goal' && deed && this.briefed !== n.def.id && !who && !road && !g.choice && k !== 'game' && (!talk || this.t - this.keyT > 7)) { if (hud.card.classList.contains('on')) { if (hud.cardLeft > 1.5) hud.cardLeft = 1.5; } else if (g.runner.ctx.stagesReached.size >= 4) this.briefed = n.def.id; else if (!this.foeNear()) { this.briefed = n.def.id; this.open('start'); } }
    if (this.shown && this.shown.why === 'start' && this.foeNear()) this.close();          // (it lay over the head of the first foe, and he struck: the line under the goal says it too)
    if (n.kind === 'goal' && deed) this.face(n);
    // how: under a new goal, till he knows it
    const btn = slots(say('en', k || ''))[0], lit = BUTTON[k], plain = !btn || k === 'choke', known = plain ? this.learnt(k) : this.learnt(btn), H = g.cues && g.cues.hands, hands = /^hands_/.test(k || '') && H && H.shown ? H.good < 2 : null,          // (something for his thumb while he waits: this line is the only one that says how, until he has it)
      how = deed && k && !this.shown && k !== 'game' && (hands ?? (!this.byThumb(k) && (!known || this.t - this.keyT < 5) && this.t - this.keyT < (road ? 5 : HOW_S))) ? this.line(k, n) : null;
    if (how) { if (this.said !== how) { this.said = how; this.how.innerHTML = how; } } this.how.classList.toggle('on', !!how);
    if (plain && k && !this.counted && this.t - this.keyT > HOW_S - 1) { this.counted = n.key; this.did(k); } if (this.counted !== n.key) this.counted = null;
    if ((k === 'hide' || k === 'choke') && this.h.moves.crouch && this.hid !== n.key) { this.hid = n.key; this.did('crouch'); } if (/drive|race/.test(k || '') && this.h.mount.gait > 1 && this.drove !== n.key) { this.drove = n.key; this.did('faster'); } if (/shoot|fight_bow/.test(k || '') && this.h.bow.aiming && this.shot !== n.key) { this.shot = n.key; this.did('draw'); } if (k !== 'ride' && this.was === 'ride' && this.h.mount.riding) this.did('whistle'); this.was = k;
    // the button is lit when it is the moment for it
    const ui = this.h.ui, near = this.at && this.at.m < 6, want = lit && btn && !known && (lit === 'context' ? !!g.hud.lastPrompt && (n.kind === 'next' || (!!g.nearestTalkable() && near)) : lit === 'crouch' ? !this.h.moves.crouch : lit === 'attack' ? this.h.melee.foes().length > 0 && near : lit === 'faster' ? this.h.mount.gait < 1 : lit === 'whistle') ? lit : null;
    if (want && ui && (!ui.glowAct || this.lit === ui.glowAct)) { this.lit = lit === 'context' && ui.meaning && ui.meaning.context === 'gprompt' ? 'gprompt' : lit; glow(ui, this.lit); } else if (this.lit) { if (ui && ui.glowAct === this.lit) glow(ui, null); this.lit = null; }
    // no headway: nearer to the goal, a count that moves, a new line said or a fight is headway
    const stays = n.d && /^(wait|survive|defend)$/.test(n.d.type) && (!this.at || this.at.m < (this.at.r || 0) + 8), m = this.at ? this.at.m : null, D = g.runner.dialogue, sig = `${hud.objNote || ''}|${D && D.current ? D.current + D.line : ''}|${n.o ? n.o.n ?? n.o.hits ?? '' : ''}|${n.o && n.o.held ? Math.round(n.o.held / 5) : ''}`;
    if (this.best == null || (m != null && m < this.best - 6) || sig !== this.sig || this.h.melee.foes().length || g.choice || k === 'game' || k === 'wait' || stays || this.shown) { this.idle = 0; if (m != null && (this.best == null || m < this.best)) this.best = m; else if (this.best == null) this.best = 0; this.sig = sig; } else this.idle += dt;
    const lost = this.idle > IDLE_S; if (lost && !road && !this.offered.has(n.key) && (!/^(next|mark)$/.test(n.kind) || this.idle > IDLE_S * 2)) { this.offered.add(n.key); this.open('idle'); this.idle = IDLE_S + 1; }
    for (const q of hud.top.querySelectorAll('.gg-q')) { q.classList.toggle('call', this.idle > IDLE_S * 0.6 || this.offered.has(n.key)); if (!q._l || q._l !== hud.lang) { q._l = hud.lang; q.setAttribute('aria-label', this.w('what_do')); } }
    const C = this.shown; if (C) { C.left -= dt; C.redraw = (C.redraw || 0) + dt; if (C.left <= 0 || n.key !== C.key || (k === 'game' && C.why !== 'ask')) this.close();          // (a small window with a task is open: it says itself what to do)
      else if (C.redraw > 0.5) { C.redraw = 0; this.fill(this.tell()); } }
  }
  // the arrow: over the goal when it is in the picture, else on a ring round the hero
  point() {
    const e = this.pinEl, at = this.at, n = this.n, path = guidance() === 'path'; let ok = !!at && !!n && path && at.m > (at.high ? 2.2 : Math.max(NEAR_M, Math.min(at.r || 0, 30))) && !(n.d && (n.d.show_blip === false && !at.foe)) && this.k !== 'game' && !this.g.inputLocked();
    if (ok) {
      const g = this.g, W = innerWidth, H = innerHeight, p = g.sceneOf(at.p); _v.set(p.x, p.y + (at.high || 3.4), p.z).project(this.h.camera); const front = _v.z > -1 && _v.z < 1, X = (_v.x * 0.5 + 0.5) * W, Y = (-_v.y * 0.5 + 0.5) * H, there = front && X > 30 && X < W - 30 && Y > -H * 0.6 && Y < H * 0.92; let seen = there, x, y, rot = 0; if (seen && at.high && at.m < 7) { ok = false; }          // (he stands before him: no mark over a face)
      // (over a button or the round map the gem would lie on it: then the arrow by the hero shows the way there)
      if (seen) { x = X; y = Math.max(this.foot(), Y); const o = this.onBtn ? 6 : 0; if ((this.onBtn = onHud(x - 26 - o, y - 14 - o, x + 26 + o, y + 36 + o))) seen = false; } else this.onBtn = false;
      if (!seen) {
        const r = this.rel(this.to || at.p), s = Math.sin(r); y = Math.max(this.foot() + 6, H * 0.5 - Math.cos(r) * H * 0.24); rot = r;
        // (beside him, not on his back and legs; nearer to the middle where the buttons begin; higher where they fill that side)
        if (y > H * 0.3 && (Math.abs(s) > 0.06 || !this.sideX)) this.sideX = s < 0 ? -1 : 1; const m = this.h.mount, B = m && (m.riding || m.driving) ? ASTRIDE : BESIDE, y0 = y, top = this.foot() + 6; let got = false;
        for (const up of [0, 26, 52, 78, 104]) { if (got || (up && y0 - up < top)) break; y = y0 - up; for (const f of [1, 0.8, 0.62, 0.4]) { x = W / 2 + s * f * Math.min(W * 0.22, 210); if (y > H * 0.3 && Math.abs(x - W / 2) < B) x = W / 2 + this.sideX * B; if ((got = !onHud(x - 26, y - 24, x + 26, y + 42))) break; } }
        // (nothing free on that side, as in a fight on a small phone: the other side of him, the arrow still points the right way)
        if (!got) for (const up of [0, 26, 52]) { if (got || (up && y0 - up < top)) break; y = y0 - up; for (const f of [1, 1.5, 2]) { x = W / 2 - this.sideX * B * f; if ((got = !onHud(x - 26, y - 24, x + 26, y + 42))) break; } }
        if (!got) { y = y0; x = W / 2 + this.sideX * B; }
      }
      e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; if (e.classList.contains('off') === seen) e.classList.toggle('off', !seen); if (!seen) this.arrow.style.transform = `rotate(${rot.toFixed(3)}rad)`;
      const t = metresText(this.metres(at), g.hud), nm = seen && !at.high && Y > this.foot() + 24 ? at.name || '' : ''; if (this.pinN.textContent !== nm) this.pinN.textContent = nm; if (this.pinM.textContent !== t) this.pinM.textContent = t; if (e.classList.contains('foe') !== !!at.foe) e.classList.toggle('foe', !!at.foe); this.pin = { x, y, seen, there, rot };
      if (!ok) this.pin = null;
    } else this.pin = null;
    if (e.classList.contains('on') !== ok) e.classList.toggle('on', ok);
    { const P = this.pin, a = this.pinM.textContent.length, b = this.pinN.textContent.length; setPin(P ? { x: P.x, y: P.y, w: Math.max(P.seen ? 13 : 20, a * 3.7 + 7, b * 3.2 + 7), top: b ? 32 : P.seen ? 13 : 20, foot: a ? 32 : P.seen ? 13 : 20 } : null); }
  }
  // where the words at the top end: the mark over a far goal stays under them
  foot() { const t = this.t; if (this.footT == null || t - this.footT > 0.4 || t < this.footT) { this.footT = t; let b = 0; const side = document.body.classList.contains('view-clear') && this.g.hud.timerBox; for (const c of this.g.hud.top.children) { if (!c.offsetHeight || c === side) continue; const r = c.getBoundingClientRect(); if (r.height && r.top < innerHeight * 0.5 && r.bottom > b) b = r.bottom; }          // (a line at the bottom, "Hold Draw", is none of them: the arrow was sent under the screen)
      this.footY = b + 22; } return this.footY; }
  testApi() { return { tell: () => { const s = this.tell(); if (s) delete s.p; return s; }, open: (w) => this.open(w || 'ask'), ask: () => this.ask(), close: () => this.close(), look: () => this.look(), state: () => ({ card: this.shown && { ...this.shown }, pin: this.pin, idle: this.idle, key: this.key, how: this.how.classList.contains('on') ? this.how.textContent : null, k: this.k || null, lit: this.lit || null, dones: this.dones || 0, briefed: this.briefed, log: this.log.slice() }), idle: (s) => { this.idle += s; } }; }
}
