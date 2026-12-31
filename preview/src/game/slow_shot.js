// Slow time with the bow, taught where it helps (docs/design/26-big-missions.md, N11): the game has had it from the first day (player/bow.js:
// Focus while the string is drawn, a tap on each foe, let go), and nobody told the player.  In a fight in groups (params.groups) with
// archers standing off, and his bow with him, he is told once in a save, one step at a time, the button lit: take the bow, hold Draw,
// tap Focus, tap each archer and let go.  A step he does himself is not said; who does something else for a while is left in peace.
import { glow } from '../ui/glow.js';
import { inputMode } from '../ui/padmode.js';
import { groupsOf } from './mission.js';

export const FLAG = 'hint.slow_shot', LEAVE_S = 30, NEAR_M = 11, FAR_M = 48;
export const TELL = {
  en: { bow: 'Archers! Take your bow.', hold: 'Hold “Draw”.', focus: 'Keep holding. Tap “Focus”: time slows down.', mark: 'Tap each archer. Then let go!', done: 'All at once! You can do this in any fight.',
    hold_m: 'Hold the right mouse button.', focus_m: 'Press E: time slows down.', mark_m: 'Pass over each archer. Then click!', hold_p: 'Hold LT.', focus_p: 'Press R3: time slows down.', mark_p: 'Pass over each archer. Then RT!' },
  hi: { bow: 'धनुर्धर! अपना धनुष लीजिए।', hold: '“खींचें” दबाए रखिए।', focus: 'दबाए रखिए। “ध्यान” दबाइए: समय धीमा होगा।', mark: 'हर धनुर्धर को छुइए। फिर छोड़ दीजिए!', done: 'सब एक साथ! यह हर लड़ाई में कर सकते हैं।',
    hold_m: 'माउस का दायाँ बटन दबाए रखिए।', focus_m: 'E दबाइए: समय धीमा होगा।', mark_m: 'हर धनुर्धर पर निशाना घुमाइए। फिर क्लिक!', hold_p: 'LT दबाए रखिए।', focus_p: 'R3 दबाइए: समय धीमा होगा।', mark_p: 'हर धनुर्धर पर निशाना घुमाइए। फिर RT!' },
};
const BUTTON = { bow: 'weapon', hold: 'draw', focus: 'dhyana', mark: 'draw' };
export class SlowShot {
  constructor(sys) { this.s = sys; this.t = 0; this.step = null; this.left = 0; this.over = false; this.tried = null; }
  get h() { const c = this.s.g.c; return (c && c.heroControls) || null; }
  archers(d) { const hero = this.s.g.heroF0(); return this.s.defeatEntities(d).filter((x) => !x.down && !x.dead && !x.gone && !x.waits && x.tac && x.tac.kind === 'archer' && (x.tac.engaged || !x.comes)).filter((x) => { const m = Math.hypot(x.pos.x - hero.x, x.pos.z - hero.z); return m > NEAR_M && m < FAR_M; }); }
  // what he has to do now, by what he does already
  now(h) { const b = h.bow, w = h.weapons; return b.volley ? 'done' : b.focus ? 'mark' : b.aiming ? 'focus' : w.bowReady || w.selected === 'bow' ? 'hold' : 'bow'; }
  update(dt) {
    const g = this.s.g, h = this.h; if (this.over && !g.flags.get(FLAG)) this.over = false; if (this.over || !h || !h.bow || !h.weapons) return; this.t -= dt; if (this.t > 0 && !this.step) return; if (this.t <= 0) this.t = 0.5;
    const o = this.s.activeDefeat().find((x) => groupsOf(x.def)), id = o && o.def.id, w = h.weapons;
    if (!this.step) {
      if (!o || this.tried === id || g.cine || !(w.back === 'bow' || w.selected === 'bow') || !(w.arrows >= 2) || (h.mount && (h.mount.riding || h.mount.driving))) return; if (g.flags.get(FLAG)) { this.over = true; return; }
      if (!this.archers(o.def).length) return; this.tried = id; this.left = LEAVE_S; this.step = 'bow'; this.said = null;
    }
    const k = this.now(h); if (k === 'done' && this.step === 'mark') { g.flags.set(FLAG, true); this.over = true; this.end(this.tell('done')); return; }
    this.left -= dt; if (!o || g.cine || this.left <= 0 || (!this.archers(o.def).length && !h.bow.focus)) { this.end(null); return; }
    if (k !== 'done') this.step = k; // (another word of the fight lay over it: "An archer aims."  That one had its time: this one again)
    const mine = this.tell(this.step), box = g.hud.hintBox, lies = box && this.said && g.hud.lastHint !== mine; this.under = lies ? (this.under || 0) + dt : 0;
    if (this.said !== this.step || this.under > 3) { this.under = 0; this.said = this.step; g.hud.showHint(mine, 60); }
    glow(h.ui, BUTTON[this.step]);
  }
  tell(k) { const g = this.s.g, L = TELL[g.hud.lang === 'hi' ? 'hi' : 'en'], m = inputMode(), touch = (this.h.input && this.h.input.device === 'touch'); return (!touch && L[k + (m === 'pad' ? '_p' : '_m')]) || L[k]; }
  end(t) { const g = this.s.g; this.step = null; this.said = null; glow(this.h.ui, null); g.hud.showHint(t, t ? 4 : undefined); }
}
