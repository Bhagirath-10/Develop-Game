// Choose by doing (docs/design/26-big-missions.md, N3): a stage that is over with any one of its goals, and two goals with params.way
// "a" and "b".  Both stand on the screen at once: two lines at the top ("Take them from behind", "or: Fight them"), and in the world
// two marks of two colours, each with one plain word and its metres.  Which it was, he says by doing it.  Without the two params
// nothing changes.  The lines and the marks are drawn by hud.js (setWays, wayMarks); here is what they say and where they are.
import * as THREE from 'three';
import { isQuiet } from './mission.js';

const P = (d, k) => (d && d.params ? d.params[k] : undefined), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const WORD = {
  en: { quiet: 'Quiet', fight: 'Fight', sneak: 'Sneak', go: 'Go', talk: 'Talk', hold: 'Hold', stay: 'Wait', take: 'Take', bring: 'Bring', follow: 'Follow', lead: 'Lead', drive: 'Drive', work: 'Do it', or: 'or' },
  hi: { quiet: 'चुपचाप', fight: 'लड़िए', sneak: 'छिपकर', go: 'जाइए', talk: 'बात कीजिए', hold: 'डटे रहिए', stay: 'रुकिए', take: 'उठाइए', bring: 'ले जाइए', follow: 'पीछे चलिए', lead: 'साथ चलिए', drive: 'रथ चलाइए', work: 'यह कीजिए', or: 'या' },
};
const OF = { defeat: 'fight', reach_unseen: 'sneak', go_to: 'go', talk_to: 'talk', defend: 'hold', survive: 'hold', wait: 'stay', collect: 'take', deliver: 'bring', follow: 'follow', escort: 'lead', drive_chariot: 'drive', race: 'drive' };
export const wayWord = (d, seen) => (isQuiet(d) && !seen ? 'quiet' : OF[d.type] || 'work');
// the open goals of the stage that are ways, when there are two of them to choose from
export function waysOf(tracker) {
  const st = tracker && tracker.stage; if (!st || st.complete_when !== 'any') return null;
  const L = tracker.active.filter((o) => o.state === 'active' && !o.def.optional && (P(o.def, 'way') === 'a' || P(o.def, 'way') === 'b')); return new Set(L.map((o) => P(o.def, 'way'))).size > 1 ? L : null;
}
// (a line of the file that begins with "Or" already does not get a second one)
const strip = (t, or) => { const w = `${or} `; if (t.slice(0, w.length).toLowerCase() !== w) return t; const r = t.slice(w.length); return r[0].toUpperCase() + r.slice(1); };
const _v = new THREE.Vector3(), _d = new THREE.Vector3();
export class TwoWays {
  constructor(sys) { this.s = sys; this.t = 0; this.on = null; }
  get g() { return this.s.g; }
  // where a way is: its place; else the nearest of those it is about
  at(o) {
    const s = this.s, g = this.g, hero = g.heroF0(), d = o.def, km = o.placeId && s.ctx.resolveLocation(o.placeId); let best = null, bd = Infinity;
    const L = d.type === 'defeat' ? s.defeatEntities(d) : d.type === 'follow' ? s.entities(d.target) : km ? [] :          // (one to follow is marked himself, not where he goes: "Walk with Drona. 104 m", and he stood behind him)
      d.target && !d.target.startsWith('loc_') ? s.entities(d.target) : [];
    for (const x of L) if (!x.down && !x.dead && !x.gone && !(d.type === 'defeat' && x.waits)) { const m = far(x.pos, hero); if (m < bd) { bd = m; best = x; } }
    return best ? { p: best.pos.clone(), m: bd, high: (best.height || 1.8) + 0.9 } : km ? { p: g.onGround(g.kmToF0(km)), m: far(g.kmToF0(km), hero), high: 3 } : null;
  }
  // one word for each; the same word twice says nothing: then the name of the place, or 1 and 2
  words(L, lang) {
    const W = WORD[lang] || WORD.en, F = this.s.fights, k = L.map((o) => { const f = F && F.on.get(o.def.id); return W[wayWord(o.def, !!f && f.alarm)]; }); if (new Set(k).size === k.length) return k;
    const n = L.map((o) => { const l = o.def.location && this.g.locs && this.g.locs.get(o.def.location), t = l && l.name ? l.name[lang] || l.name.en : ''; return t && t.length <= 18 ? t : ''; }); return n.every(Boolean) && new Set(n).size === n.length ? n : k.map((w, i) => `${w} ${i + 1}`);
  }
  update(dt) {
    const g = this.g, hud = g.hud, r = g.runner; if (!hud || !hud.setWays) return; const L = r && r.state === 'stage' && r.ctx ? waysOf(r.tracker) : null;
    if (!L) { if (this.on) { this.on = null; hud.setWays(null); hud.wayMarks(null); } return; }
    const lang = hud.lang === 'hi' ? 'hi' : 'en', W = this.words(L, lang), text = (t) => (t ? r.ctx.text(t) : ''), show = L.find((o) => o.def.id === hud.objId) || L[0];
    const key = lang + '|' + show.def.id + '|' + L.map((o, i) => `${o.def.id} ${W[i]} ${o.note ? o.note.en : ''}`).join('|');
    if (key !== this.on) { this.on = key; hud.setWays({ first: P(show.def, 'way'), or: WORD[lang].or, rest: L.filter((o) => o !== show).map((o) => ({ way: P(o.def, 'way'), text: strip(text(o.def.hud), WORD[lang].or), note: text(o.note) })) }); }
    if (g.cine || g.choice || (g.inputLocked && g.inputLocked()) || this.s.dark) { hud.wayMarks(null); return; }
    this.t -= dt; if (this.t <= 0 || !this.where || this.where.length !== L.length) { this.t = 0.2; this.where = L.map((o) => this.at(o)); }
    hud.wayMarks(L.map((o, i) => { const at = this.where[i]; return at && { way: P(o.def, 'way'), word: W[i], ...at, ...this.onScreen(at) }; }).filter(Boolean));
  }
  // over the place when it is in the picture, else at the edge of a ring round the hero, with an arrow (goal_card.js point)
  onScreen(at) {
    const g = this.g, cam = (g.c && g.c.camera) || g.camera, w = innerWidth, h = innerHeight, p = g.sceneOf(at.p); _v.set(p.x, p.y + at.high, p.z).project(cam);
    const x = (_v.x * 0.5 + 0.5) * w, y = (-_v.y * 0.5 + 0.5) * h; if (_v.z > -1 && _v.z < 1 && x > 40 && x < w - 40 && y > -h * 0.6 && y < h * 0.92) return { x, y, seen: true, rot: 0 };
    cam.getWorldDirection(_d); const e = g.state.pos, rot = wrap(Math.atan2(_d.x, _d.z) - Math.atan2(p.x - e.x, p.z - e.z)); return { x: w / 2 + Math.sin(rot) * Math.min(w * 0.22, 210), y: h * 0.5 - Math.cos(rot) * h * 0.24, seen: false, rot };
  }
}
