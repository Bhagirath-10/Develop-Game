// The road stays free.  On a phone the mission's name, the goal in two lines, the clock and a hint stood one under the other in the middle of
// the picture, just where the road, the people who cross it and the next turn are (and, in a fight, the foe).  So while he rides or drives, and
// while foes stand round him, the words go to the top edge (touch only):
//   - the goal is ONE line with its metres in the row of the small buttons (on a narrow phone right under that row); a new goal stands there whole
//     for NEW_S seconds, then short (roadGoal); the mission's name and the step wait till he stops;
//   - the clock is small beside the round map; a hint, a warning, a note stands under the goal's line and is soon gone;
//   - no card opens by itself while he drives (goal_card.js): it comes when he stops.  "?" brings the whole goal at any time.
// He stands, or the fight is over: all is as it was.  A class on <body>: view-clear, with view-road or view-fight, view-row (the line is in the
// row of the buttons), view-new (a new goal, whole).  Cheap: asked ten times a second by hudmode.js; the text is measured only when it changes.
import { roadGoal } from '../game/subpages.js';

export const NEW_S = 4.5;
const GO = 1.2, STAND = 0.6, HOLD_MS = 1500, FOE_M = 9, ROW_W = 270;          // m/s; ms; m; px (the least width for a line among the buttons)
const CSS = `
body.view-clear #game-ui .g-top { gap: 3px; }
body.view-clear.view-row #game-ui .g-top { top: calc(var(--hm-t, 12px) - 3px); left: var(--st-l, 124px); right: auto; width: calc(var(--st-w, 300px) - 2px); }
body.view-clear:not(.view-row) #game-ui .g-top { left: calc(var(--hm-l, 12px) + var(--feed-w, 150px) + 8px); right: calc(var(--rm-r, 6px) + var(--radar, 104px) + 8px); }
body.view-clear.view-row #hero-ui .hc-status { visibility: hidden; }
#game-ui .g-top > :is(.g-objective, .g-next) .t { min-width: 0; }
body.view-clear #game-ui .g-top > .g-objective.gg::before, body.view-clear #game-ui .g-top > .g-next.gg::before, body.view-clear #game-ui .g-top > .g-next.gg i { content: none; display: none; }
body.view-clear #game-ui .g-top > .g-objective.gg.on, body.view-clear #game-ui .g-top > .g-next.gg.on { font-size: 13.5px; line-height: 1.3; min-height: 24px; padding: 3px 38px 3px 10px; }
body.view-clear:not(.view-new) #game-ui .g-top > .g-objective.gg.on, body.view-clear #game-ui .g-top > .g-next.gg.on { display: flex; align-items: center; justify-content: center; column-gap: 0; }
body.view-clear:not(.view-new) #game-ui .g-top > .g-objective.gg.on > .t, body.view-clear #game-ui .g-top > .g-next.gg.on > .t { flex: 0 1 auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
body.view-clear #game-ui .g-top > :is(.g-objective, .g-next).gg.on > .d { flex: none; white-space: pre; } body.view-clear #game-ui .g-top > .g-next.gg.on > .d:not(:empty)::before { content: " · "; }
body.view-clear.view-fight:not(.view-new) #game-ui .g-top > .g-objective.gg.on > .d { flex: 0 1 auto; min-width: 40%; overflow: hidden; text-overflow: ellipsis; }
body.view-clear #game-ui .gg-q { width: 44px; right: -4px; } body.view-clear #game-ui .gg-q::before { left: 11px; top: 11px; width: 22px; height: 22px; font-size: 13px; line-height: 19px; }
body.view-clear #game-ui .g-top > :is(.g-hint, .gg-how, .g-warning, .g-jobstat, .g-archery, .g-clue) { font-size: 13px; line-height: 1.3; padding: 3px 10px; }
body.view-clear #game-ui.hi .g-top > :is(.g-hint, .gg-how, .g-warning, .g-objective, .g-next) { font-size: 14px; }
body.view-clear #game-ui .g-top:has(> .g-warning.on) > :is(.g-hint, .g-toast), body.view-clear:not(.view-fight.view-row) #game-ui .g-top:has(> .g-toast > *) > .g-hint, body.view-clear #game-ui .g-top:has(> .g-hint.on, > .g-toast > *, > .g-warning.on) > .g-jobstat { display: none; }
body.view-clear #game-ui .g-top > .g-toast > .g-toastline { font-size: 13px; padding: 2px 10px; }
body.view-clear #game-ui .g-top > .g-way2 > div { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
body.view-clear #game-ui .g-top > .g-teaser { padding: 4px 12px; } body.view-clear #game-ui .g-top > .g-teaser :is(p, em) { display: none; }
body.view-clear #game-ui .g-top > .g-timers { position: fixed; left: auto; flex-direction: column; align-items: flex-end; gap: 3px; top: calc(var(--hm-t, 12px) + var(--row-h, 48px) + 5px); right: calc(var(--rm-r, 6px) + var(--radar, 104px) + 6px); }
body.view-clear:not(.view-row) #game-ui .g-top > .g-timers { top: calc(var(--bars-t, 110px) + var(--hc-bars-h, 0px) + 6px); right: var(--rm-r, 6px); }
body.view-clear:not(.view-row):has(.g-heat.on):has(.g-timers > div) #game-ui .g-top { right: calc(var(--rm-r, 6px) + var(--radar, 104px) + 74px); }          /* (watchmen after him: their drums are under the map, so the clock stands left of it, beside the line) */
body.view-clear:not(.view-row):has(.g-heat.on) #game-ui .g-top > .g-timers { top: calc(var(--hm-t, 12px) + var(--row-h, 48px) + 9px); right: calc(var(--rm-r, 6px) + var(--radar, 104px) + 6px); }
body.view-clear #game-ui .g-timers div { padding: 1px 8px 2px; } body.view-clear #game-ui .g-timers b { font-size: 15px; } body.view-clear #game-ui .g-timers span { display: none; }
body.view-clear.view-tray #game-ui .g-top > .g-timers { margin-right: 58px; }
body.view-clear.view-row .gg-done { top: calc(var(--hm-t, 12px) - 3px); left: calc(var(--st-l, 124px) + var(--st-w, 300px) / 2); max-width: var(--st-w, 300px); box-sizing: border-box; font-size: 13.5px; white-space: nowrap; } body.view-clear .gg-done span { overflow: hidden; text-overflow: ellipsis; }
body.view-road .fx-stamp { bottom: auto; top: calc(var(--feed-t, 68px) + 4px); left: var(--hm-l, 12px); max-width: var(--feed-w, 160px); } body.view-road .fx-stamp b { font-size: 17px; } body.view-road .fx-stamp span { font-size: 10px; margin-top: 2px; padding-top: 2px; letter-spacing: 0.1em; } body.view-road:has(.g-feedline) .fx-stamp { opacity: 0; }
`;

// is he on the move, or in a fight: pure (test_road_view.mjs).  s = { seated, speed, fight, choice }; st = the state before { why, t }
export function viewOf(s, st, now) {
  if (s.choice) return { why: null, t: now };
  const why = s.fight ? 'fight' : s.seated && s.speed > (st.why === 'road' ? STAND : GO) ? 'road' : null; if (why) return { why, t: now };
  return st.why && now - st.t < HOLD_MS && (st.why === 'fight' || s.seated) ? st : { why: null, t: now };
}

export class RoadView {
  constructor(ctl) {
    this.c = ctl; this.h = ctl.h; this.st = { why: null, t: 0 }; this.off = false; this.last = null; this.goal = null; this.goalT = -1e9; this.fitKey = '';
    if (!document.getElementById('road-css')) { const s = document.createElement('style'); s.id = 'road-css'; s.textContent = CSS; document.head.appendChild(s); }
  }
  // how fast he goes, and whether something carries him: his own horse or car, an elephant, a car somebody else drives
  speed(now) {
    const h = this.h, mt = h.mount, x = mt.riding ? mt.horse : mt.driving ? mt.chariot : null, p = h.state.pos, L = this.last; let v = x ? Math.abs(x.speed || 0) : 0;
    if (!x && L && now > L.t) { const d = Math.hypot(p.x - L.x, p.z - L.z), s = (now - L.t) / 1000; v = d < 8 ? d / Math.max(s, 0.05) : 0; }
    this.last = { x: p.x, z: p.z, t: now }; return v;
  }
  // (one who fights him: a guard who has not seen him is no fight, and what he has to do about him stays whole)
  fight() {
    const h = this.h; if (h.ctxNow !== 'melee' && !h.melee.lock) return false; const me = h.state.pos;
    return h.melee.foes().some((a) => { if (a.down || (a.kind === 'mission' && a.ref && a.ref.task !== 'fight_player')) return false; const p = a.pos(this._v || (this._v = me.clone())); return Math.hypot(p.x - me.x, p.z - me.z) < FOE_M; });
  }
  update(now) {
    const h = this.h, g = h.game, bd = document.body.classList; if (!g || !g.hud) return; const mt = h.mount, el = h.elephants && h.elephants.on;
    const seated = !!(mt.riding || mt.driving || el || (g.sys && g.sys.vehicle)), s = { seated, speed: this.speed(now), fight: this.fight(), choice: !!g.choice };
    this.st = !this.off && bd.contains('hero-touch') ? viewOf(s, this.st, now) : { why: null, t: now }; const why = this.st.why, hud = g.hud, text = hud.render.objective || null;
    if (text !== this.goal) { this.goal = text; this.goalT = now; }
    const set = (k, on) => { if (bd.contains(k) !== on) bd.toggle(k, on); }, w = parseFloat(document.documentElement.style.getPropertyValue('--st-w')) || 0;
    set('view-clear', !!why); set('view-road', why === 'road'); set('view-fight', why === 'fight'); set('view-row', !!why && w >= ROW_W); set('view-new', !!why && now - this.goalT < NEW_S * 1000); set('view-tray', !!why && !!this.c.trayOpen);
    this.fit(hud, !!why && !bd.contains('view-new'), w);
  }
  // the goal's words: short while the road is kept free, whole as soon as it is not
  fit(hud, short, w) {
    const t = hud.objBox.querySelector('.t'), key = `${short}|${this.goal}|${Math.round(w)}|${innerWidth}|${hud.lang}`; if (!t || !this.goal) { this.fitKey = ''; return; }
    if (this.fitKey === key && t === this.el) return; this.fitKey = key; if (t !== this.el) { this.el = t; this.whole = t.textContent; }
    if (!short) { if (t.style.fontSize) t.style.fontSize = ''; if (t.textContent !== this.whole) t.textContent = this.whole; return; }
    const d = hud.objBox.querySelector('.d'); const fits = (s) => { t.textContent = s; return t.scrollWidth <= t.clientWidth + 1; }; t.style.fontSize = ''; if (!fits(roadGoal(this.whole, fits))) { t.style.fontSize = '12px'; roadGoal(this.whole, fits); }          // ("Race back to the arena gate": a little smaller, before it ends in dots)
    if (d) t.title = this.whole;
  }
  testApi() { return { why: () => this.st.why, off: (v) => { this.off = !!v; }, goal: () => (this.el ? this.el.textContent : null), whole: () => this.whole || null }; }
}
