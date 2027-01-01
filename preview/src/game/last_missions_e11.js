// What the last missions "Two Old Fools" and "The Song on the Road" need and nothing else has (docs/design/28-endings.md, package E11), asked for with
// plain params of a goal; the C# runtime needs none of it, a mission without them pays nothing:
//   field    (race)   a race that is really driven (race_field.js): { "course": "ring", "at": loc, "half": 16, "long": 170, "line": 150 } or { "way": [locs] },
//                     "cars": [{ id, top, bend, habit, lane, off, cloth, npc }], "round": 1, "of": 4, "to": rounds, "last": true, "soft": [[s, l, r]],
//                     "gone_flag": who is out already, "lost_flag": he was the last of the round, "breaks": { who, s, l }, "mode": "hunt", "strings": 3
//   flame    (go_to)  he carries a small flame: a gust comes, he stands still and holds his hand before it: { "lamps": [locs], "out_flag", "dies_at": m }
//   wheel    (go_to)  he rolls a chariot wheel before him: { "fell_flag" }; round a corner too fast it falls over
//   crowd    (any)    people who look on, in one mesh: { "where": "ring" | [[loc, n, spread m, sit]], "n": [few, many], "joy": 0..1, "face": loc }
//   river    (any)    the people of the river: { "from": loc, "rows": n, "counter": who came in }
//   strings  (any)    how many strings his lute has is shown
import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import { part, plainMat } from './prop_plain.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Field, FIELD_GRID, Track, CAR, HALF, ring, road, roundEnds } from './race_field.js';
import { Teams, Crowd, readyTeams } from './race_teams.js';
import { RQ } from '../render/quality.js';
import { greyHair } from './ending_scene.js';

const MINE = /^ch18_end_(two_old_fools|the_song_on_the_road)$/, OLD = ['ashu'];

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), P = (d, k) => (d && d.params ? d.params[k] : undefined), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turnBy = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), rnd = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
export const NAMES = { ashu: { en: 'Ashu', hi: 'आशु' }, madra: { en: 'Madra', hi: 'मद्र' }, kosala: { en: 'Kosala', hi: 'कोसल' }, kashi: { en: 'Kashi', hi: 'काशी' }, vatsa: { en: 'Vatsa', hi: 'वत्स' }, matsya: { en: 'Matsya', hi: 'मत्स्य' }, chedi: { en: 'Chedi', hi: 'चेदि' }, boy: { en: 'The boy', hi: 'लड़का' } };
export const WORDS = {
  ready: { en: 'Hold them ...', hi: 'रोके रखिए ...' }, go: { en: 'Go!', hi: 'चलो!' }, round: { en: 'Round {n} of {of}', hi: 'चक्कर {n} / {of}' }, last: { en: 'The last round!', hi: 'आख़िरी चक्कर!' }, out: { en: '{who} is out', hi: '{who} बाहर' },
  place: { en: 'Place', hi: 'स्थान' }, shout: { en: '{who} leans over! Brake or move away', hi: '{who} झुक रहा है! धीमे हों या हटें' }, hit: { en: '{who} hits you!', hi: '{who} ने टक्कर मारी!' }, hit_him: { en: 'You push {who} away', hi: 'आपने {who} को हटा दिया' }, soft: { en: 'Soft sand. Keep to the hard track', hi: 'नरम रेत। पक्की राह पर रहिए' }, far: { en: 'The turn is the other way!', hi: 'मोड़ दूसरी ओर है!' },
  danger: { en: 'You are last! Pass one before the line', hi: 'आप सबसे पीछे हैं! रेखा से पहले किसी को पार करें' },
  reach: { en: 'A hand reaches for the lute! Push his car', hi: 'एक हाथ वीणा पर आता है! उसके रथ को धक्का दें' }, grab: { en: 'A string is gone', hi: 'एक तार टूट गया' }, saved: { en: 'The lute is safe', hi: 'वीणा बच गई' }, done: { en: 'One car stays behind!', hi: 'एक रथ पीछे रह गया!' },
  gust: { en: 'Wind! Stand still', hi: 'हवा! ठहर जाइए' }, flame_out: { en: 'It is out. Light it again at a lamp', hi: 'बुझ गया। किसी दीये से फिर जलाइए' }, lit: { en: 'It burns again', hi: 'फिर जल उठा' }, fell: { en: 'The wheel falls over. You pick it up', hi: 'पहिया गिर पड़ा। आप उसे उठाते हैं' },
};
const word = (k, lang, o = {}) => (WORDS[k][lang] || WORDS[k].en).replace(/\{(\w+)\}/g, (_, x) => o[x] ?? '');
const CSS = `#game-ui .e11-badge { position: fixed; left: calc(var(--sa-l, 0px) + 14px); top: calc(var(--sa-t, 0px) + 60px); display: none; align-items: baseline; gap: 10px; padding: 3px 14px 4px; border-radius: 16px; background: rgba(20, 12, 6, 0.66); color: #f4e6c6; font: 600 14px/1.25 system-ui, 'Noto Sans Devanagari Variable', sans-serif; white-space: nowrap; pointer-events: none; z-index: 5; box-shadow: 0 0 0 1px rgba(240, 205, 130, 0.35); }
#game-ui .e11-badge.on { display: flex; } #game-ui .e11-badge b { font-size: 24px; line-height: 1; color: #ffd873; } #game-ui .e11-badge.bad b { color: #ff8a66; } #game-ui .e11-badge i { font-style: normal; opacity: 0.85; } #game-ui .e11-badge s { text-decoration: none; color: #ffd873; letter-spacing: 3px; } #game-ui .e11-badge s u { text-decoration: none; opacity: 0.25; }
#game-ui.cine .e11-badge, body.ui-on .e11-badge, body.hc-modal .e11-badge, body.sg-on .e11-badge { display: none; }
#game-ui .e11-side { position: fixed; top: 30%; bottom: 24%; width: 10px; display: none; background: linear-gradient(90deg, rgba(232, 84, 48, 0.9), rgba(232, 84, 48, 0)); pointer-events: none; z-index: 4; } #game-ui .e11-side.l { left: 0; display: block; } #game-ui .e11-side.r { right: 0; display: block; transform: scaleX(-1); }`;

export class LastMissionsE11 {
  constructor(sys) {
    this.sys = sys; this.g = sys.g; this.R = this.Fl = this.Wh = this.Cr = this.Ri = null; this.crowds = null; this.n = { knocks: 0, out: 0, grabs: 0, falls: 0, gusts: 0, lost: 0 }; const b = this.g.bus;
    b.on('ObjectiveStarted', (e) => this.begin(e.def)); for (const k of ['ObjectiveEnded', 'ObjectiveCompleted']) b.on(k, (e) => this.end(e.objectiveId)); b.on('StageStarted', () => this.stage()); for (const k of ['MissionEnded', 'MissionRetry', 'MissionSkipped']) b.on(k, () => this.clear());
  }
  get lang() { return this.g.hud.lang === 'hi' ? 'hi' : 'en'; }
  say(k, s = 2.2, o) { this.g.hud.toast(word(k, this.lang, o), s); }
  who(id) { return (NAMES[id] && NAMES[id][this.lang]) || this.g.hud.name(id); }
  loc(id) { return this.g.locF0(id); }
  flag(f, v = true) { if (f && this.g.flags) this.g.flags.set(f, v); }
  get(f) { return f && this.g.flags ? this.g.flags.get(f) : undefined; }
  one(id) { const n = id && this.sys.entities(id)[0]; return n && !n.gone ? n : null; }
  hard() { const s = typeof document !== 'undefined' && document.body ? document.body.dataset.difficulty || '' : ''; return /easy|katha/i.test(s) ? 0 : /hard|maha/i.test(s) ? 2 : 1; }
  quiet() { return !!(this.g.cine || (this.sys.view && this.sys.view.on) || this.sys.watching); }
  fame() { try { const c = this.g.campaign, D = c && c.doors, v = D && D.values && D.values(); return clamp(Number(v && v.p_bhanu && v.p_bhanu.fame) || 5, 0, 10); } catch { return 5; } }
  snd(n, o = {}) { try { audio.play(n, { pos: o.at ? this.g.sceneOf(o.at) : this.g.sceneOf(this.g.heroF0()), ref: 9, prio: 2, ...o }); } catch { /* no sound */ } }
  talk(id) { const r = this.g.runner, x = r && r.ctx, v = x && x.conversation && x.conversation(id); if (v && r.dialogue && !(x.finishedConversations && x.finishedConversations.has(id))) try { r.dialogue.play(v, x); } catch { /* the race goes on without the line */ } }
  car() { const m = this.g.c.heroControls && this.g.c.heroControls.mount; return m && m.driving && m.chariot ? m.chariot : null; }

  begin(d) {
    if (this.Go && !(d && d.params && d.params.during)) this.Go = null; if (!d || !d.params) return; const p = d.params, id = d.id; if (p.afoot) { const m = this.g.c.heroControls && this.g.c.heroControls.mount; if (m && m.driving) m.leaveChariot(); else if (m && m.riding) m.dismount(true); } if (p.lute) this.strum(); if (p.talk || p.slow_mps || p.drums) this.Go = { id, talk: p.talk || [], i: 0, m: 0, was: null, slow: Number(p.slow_mps) || 0, drums: !!p.drums, t: 0 }; if (p.knock) this.Kn = { id, c: p.knock }; if (p.knock && p.knock.clear) this.knock(p.knock, 2.2); if (p.flame) this.Fl = { id, c: p.flame, lit: true, k: 1, t: 0, next: 4.5, blow: 0, warn: 0, s: 0, ...(this.Fl && this.Fl.mesh ? { mesh: this.Fl.mesh } : {}) }; else if (this.Fl) this.dropFlame();
    if (p.wheel) this.Wh = { id, c: p.wheel, spin: 0, tilt: 0, down: 0, mesh: null, yaw: null }; if (p.crowd) this.people(p.crowd); if (p.joy !== undefined) this.joy = p.joy; if (p.river) this.Ri = { id, c: p.river, n: this.Ri ? this.Ri.n : 0 };
  }
  end(id) { if (this.Go && this.Go.id === id) this.Go = null; if (this.Kn && this.Kn.id === id) { const k = this.Kn.c; this.Kn = null; if (!k.clear) this.knock(k); if (k.say) this.talk(k.say); } if (this.Fl && this.Fl.id === id) this.dropFlame(); if (this.Wh && this.Wh.id === id) this.dropWheel(); if (this.Ri && this.Ri.id === id) this.Ri.over = true; }
  // the next stage: people and teams stay as long as it asks for them
  stage() { if (this.g.def && MINE.test(this.g.def.id)) try { readyTeams(this.g); } catch { /* they come later */ } const r = this.g.runner, x = r && r.ctx, st = x && x.def && (x.def.stages || []).find((q) => q.id === x.stageId), has = (k) => !!st && st.objectives.some((o) => P(o, k)); if (this.R && !has('field')) this.dropField(); if (this.crowds && !has('crowd')) this.dropCrowd(); if (!has('river')) this.Ri = null; }
  // three strings, softly: the tune of his song
  strum() { [1, 1.122, 1.335, 1.498, 1.335, 1.122, 1, 0.841, 1].forEach((r, i) => this.snd('vina', { gain: 0.34, rate: r * 0.9, delay: 0.3 + i * 0.62, bus: 'sfx' })); }
  // he knocks on a wheel: dull wood, or one that rings
  knock(k, later = 0) { for (const i of [0, 1]) { this.snd('hit_wood', { gain: 1, rate: k.rate || 1, delay: later + i * 0.34 }); if (k.clear) this.snd('chime_gold', { gain: 0.3, rate: 0.72, delay: later + i * 0.34 }); if (k.rattle) this.snd('hit_wood', { gain: 0.5, rate: 1.9, delay: later + i * 0.34 + 0.07 }); } }
  clear() { this.Go = this.Kn = null; this.dropField(); this.dropFlame(); this.dropWheel(); this.dropCrowd(); this.Ri = null; }

  // ================================================================ the race
  track(c) {
    if (c.way) { const pts = c.way.map((l) => this.loc(l)).filter(Boolean).map((p) => ({ x: p.x, z: p.z })); return pts.length > 1 ? road(pts, c.round_m || 14) : null; }
    const o = this.loc(c.at); return o ? ring({ x: o.x + (c.off ? c.off[0] : 0), z: o.z - (c.off ? c.off[1] : 0) }, c.half || 16, c.long || 170, c.line || 150) : null;
  }
  // systems.js startRace asks: is it one of these?
  takes(d) {
    const c = P(d, 'field'); if (!c) return false; const g = this.g, sys = this.sys, T = this.R ? this.R.T : this.track(c); if (!T) return false;
    if (!sys.vehicle) { const v = typeof P(d, 'vehicle') === 'string' ? P(d, 'vehicle') : 'chariot'; sys.vehicle = v; sys.carHere(); g.bus.emit('PlayerVehicleChanged', { vehicle: v }); }
    const on = !!(this.R && this.R.F); if (!on) this.grid(d, c, T);
    const R = this.R; R.d = d; R.c = c; R.id = d.id; R.home = []; R.to = (Number(c.to) || (T.closed ? Number(c.round) || 1 : 1)) * T.L; R.F.o.last = !!c.last; R.F.o.calm = !!c.calm; R.done = false; R.t = 0; R.said = 0; R.broke = false; R.from = ((Number(c.round) || 1) - 1) * (T.closed ? T.L : 0); R.ti = 0; this.slack();
    const route = [], from = on ? R.F.hero.s : 0; for (let s = Math.ceil((from + 18) / 40) * 40; s < R.to - 12; s += 40) route.push({ km: g.f0ToKm(this.pt(T.at(s))), id: 'mark', s }); route.push({ km: g.f0ToKm(this.pt(T.at(R.to))), id: d.location || 'finish', s: R.to });
    sys.race = { field: true, objectiveId: d.id, route, path: route, next: 0, t: 0, len: R.to - from, rivals: R.F.cars.filter((x) => x.npc).map((x) => ({ id: x.npc, time: Infinity })), start: g.f0ToKm(this.pt(T.at(from))), laps: 1, perLap: route.length, on: true, sport: true, lanes: this.lanes() };
    this.mark(); this.badge(true); if (!on && !c.at_s && c.hold_s !== 0) { R.hold = Number(c.hold_s) || 2.6; this.say('ready', R.hold); } else if (T.closed) this.say(c.last ? 'last' : 'round', 2.4, { n: c.round || 1, of: c.of || 1 }); return true;
  }
  pt(q) { return this.g.onGround(V(q.x, 0, q.z)); }
  // everybody at the line: the player in the middle of the first row
  grid(d, c, T) {
    this.dropField(); const g = this.g, gone = String(this.get(c.gone_flag) || '').split(',').filter(Boolean); let list = (c.cars || []).filter((x) => !gone.includes(x.id)); const most = c.most || list.length; while (list.length > most) { const w = list.filter((x) => !x.npc).sort((a, b) => a.top - b.top)[0]; if (!w) break; list = list.filter((x) => x !== w); gone.push(w.id); }
    if (c.mode !== 'hunt' && this.n.lost) list = list.map((x) => ({ ...x, top: (x.top || 10.3) * (1 - 0.02 * Math.min(3, this.n.lost)) }));          // (who was last of a round has it a little easier the next time)
    const hunt = c.mode === 'hunt', at = Number(c.at_s) || 0, base = (T.closed ? (Number(c.round) || 1) - 1 : 0) * T.L + at, spot = (x, i) => { const q = hunt ? { s: -20 - 11 * i, l: 0 } : FIELD_GRID(i); return { ...q, s: q.s + base + (at ? 9 : 0) }; }, F = new Field(T, list.map((x, i) => ({ ...x, ...spot(x, i) })), { hard: this.hard(), mode: c.mode || 'race', half: c.half_w || (T.closed ? HALF : 5), soft: (c.soft || []).map(([s, l, r]) => ({ s, l, r })), ...(c.rules || {}) });
    const R = this.R = { F, T, c, teams: new Teams(g, F.cars.map((x) => ({ cloth: x.cloth }))), gone, left: null, strings: Number(c.strings) || 0, map: new Map() };
    const car = this.car(), q = T.point(at, 0); if (car && !c.rolling) { const p = this.pt(q); car.pos.copy(g.sceneOf(p)); car.yaw = q.yaw; car.speed = 0; g.state.pos.copy(car.pos); g.state.yaw = q.yaw; g.state.camYaw = q.yaw; const m = g.c.heroControls.mount; m.gait = 0; }
    const h = car ? car.pos.clone().sub(g.root.position) : g.heroF0(); F.see(h.x, h.z, car ? car.yaw : q.yaw, 0, true); F.hero.s += base - at; if (c.broken) { const b = F.car(c.broken[0]); if (b) { b.s = base - at + c.broken[1]; b.l = b.stop = c.broken[2]; b.v = 0; F.out(b.id, 'broken'); R.broke = true; } } if (R.F.o.soft.length) this.sand(R); if (T.closed) this.rails(R);
  }
  slack() { const R = this.R, L = R.F.live().filter((x) => !x.npc).sort((a, b) => a.top - b.top); R.F.o.slack = L.length && !R.c.last ? L[0].id : null; }
  lanes() {
    const me = this; return { cars: new Map(), turns: () => false, stops: (p, yaw, step) => { const R = me.R; if (!R || step <= 0) return null; const F = R.F, H = F.hero; for (const c of F.cars) { if (c.state === 'gone') continue; const d = c.s - H.s; if (d > 0 && d < CAR.len + 0.25 + step && Math.abs(c.l - H.l) < 1.1) return c.v; } return null; } };
  }
  mark() { const r = this.sys.race, nx = r && r.route[r.next], g = this.g; if (nx) g.hud.setBlip('obj:' + r.objectiveId, { pos: nx.km, kind: 'objective', radius: 10, location: null }); }
  race(dt) {
    const R = this.R, r = this.sys.race, g = this.g; if (!R || !r || !(dt > 0)) return; const F = R.F, H = F.hero, car = this.car(); if (this.quiet()) { this.bodies(0); return; } dt = Math.min(dt, 0.1);
    if (R.hold > 0) { R.hold -= dt; if (car) { car.speed = 0; } this.bodies(dt); if (R.hold <= 0) { this.say('go', 1.4); try { audio.ui('start'); } catch { /* no sound */ } const m = g.c.heroControls.mount; if (m && m.gait < 2) m.gait = 2; for (const c of F.cars) c.v = 0; } return; }
    r.t += dt; R.t += dt; const tk = P(R.d, 'field').talk; while (tk && R.ti < tk.length && F.hero.s - R.from >= tk[R.ti][0]) { const q = tk[R.ti++]; if (q.length < 4 || (this.get(q[2]) ?? false) === q[3]) this.talk(q[1]); } const h = car ? car.pos.clone().sub(g.root.position) : g.heroF0(); F.see(h.x, h.z, car ? car.yaw : g.state.yaw, car ? car.speed : 0);
    // off the track, or in the soft sand: slow going
    if (car) { const off = Math.abs(H.l) > F.o.half + 1.2, soft = F.inSoft(H.s, H.l); if (off || soft) { car.speed = Math.min(car.speed, Math.max(off ? 5.6 : 6.6, car.speed - 9 * dt)); R.softT = (R.softT || 0) + dt; if (R.softT > 0.5 && !(R.softSaid > R.t)) { R.softSaid = R.t + 14; this.say('soft', 2.4); } } else R.softT = 0; }
    F.step(dt); if (car) this.pushed(car, H, dt); for (const e of F.take()) this.event(R, e); this.bodies(dt); if (R.T.closed) this.rest(R); this.joyOf(R);
    while (r.next < r.route.length && H.s >= r.route[r.next].s - 9 && Math.abs(H.l) < F.o.half + 9) { r.next++; this.mark(); }
    if (R.T.closed && Math.cos(H.yaw) < -0.2 && (car ? car.speed : 0) > 2 && !(R.back > R.t)) { R.back = R.t + 6; this.say('far', 2.4); }
    if (R.done) return; const B = R.c.breaks, bs = B ? R.from + B.s : 0; if (B && !R.broke && F.car(B.who) && H.s > bs - 60) { const a = F.car(B.who); a.off = 8; if (a.s >= bs || H.s >= bs + 4) { R.broke = true; if (a.s < bs || a.s > bs + 8) a.s = bs; F.out(B.who, 'broken'); a.stop = B.l; this.snd('hit_wood', { at: this.at(a), gain: 1.2, rate: 0.7 }); this.talk(B.conversation); } }
    const E = roundEnds(F, R.to, R.home); if (!R.T.closed) { if (H.s >= R.to - 6) this.finish(R, R.c.mode === 'hunt' ? 1 : F.place()); return; }
    if (R.broke && B) { this.finish(R, F.place()); return; } if (E.place) { this.finish(R, E.place); return; }
    if (E.last === 'hero' && !R.c.last) { R.done = true; this.n.lost++; this.flag(R.c.lost_flag); return; }
    if (E.last === 'hero' && R.t > 8 && R.c.last && H.s < R.to - 90) this.finish(R, E.left.length + R.home.length);
  }
  finish(R, place) { R.done = true; this.sys.race.done = true; R.place = place; if (R.T.closed && !R.c.last && !R.c.breaks) R.tail = { to: R.to, home: R.home.slice() }; this.g.bus.emit('RaceFinished', { place, objectiveId: R.id, leadM: 0 }); }
  // the last of the round he has just driven goes out, a moment later
  rest(R) { const Q = R.tail; if (!Q) return; const e = roundEnds(R.F, Q.to, Q.home); if (!e.last || e.last === 'hero') return; R.tail = null; R.F.out(e.last); R.gone.push(e.last); this.n.out++; this.flag(R.c.gone_flag, R.gone.join(',')); this.say('out', 2.6, { who: this.who(e.last) }); this.slack(); }
  at(c) { const q = this.R.T.point(c.s, c.l); return this.pt(q); }
  pushed(car, H, dt) {
    if (H.slow) { car.speed *= H.slow; H.slow = 0; } if (Math.abs(H.push) < 0.02) { H.push = 0; return; } const f = this.R.T.at(H.s), k = Math.sign(H.push), dir = V(f.sx * k, 0, f.sz * k), m = Math.min(Math.abs(H.push) * dt, 0.5); H.push *= Math.exp(-3.2 * dt); const W = this.g.c.wallAhead; if (W && W(car.pos, dir, m + 1.3)) { H.push = 0; return; } car.pos.addScaledVector(dir, m); this.g.state.pos.copy(car.pos);
  }
  event(R, e) {
    const c = R.F.car(e.id), who = this.who(e.id), at = c && this.at(c), f = this.g.feel;
    if (e.type === 'shout') { this.warn(e.side, 1.0); this.say('shout', 1.5, { who }); this.snd('shout_halt', { at, gain: 0.9, rate: 1.1 }); }
    if (e.type === 'knock') { this.n.knocks++; this.flag(R.c.knock_flag); if (f) f.shake(e.by === 'him' ? 0.14 : 0.08); this.snd('hit_wood', { at, gain: 1.2, rate: 0.62 }); this.snd('hit_wood', { at, gain: 0.7, rate: 1.1, delay: 0.09 }); if (e.by === 'him') this.say('hit', 1.6, { who }); if (e.by === 'me' && R.c.mode !== 'hunt') this.say('hit_him', 1.4, { who }); if (e.by === 'me' && R.c.mode === 'hunt') this.say('saved', 1.4); this.warn(0); }
    if (e.type === 'reach') { this.warn(e.side, 2.2); this.say('reach', 2); this.snd('shout_halt', { at, gain: 0.8, rate: 0.9 }); } if (e.type === 'miss') this.warn(0);
    if (e.type === 'grab') { this.warn(0); this.n.grabs++; R.strings = Math.max(0, R.strings - 1); this.say('grab', 2); this.snd('vina', { gain: 1, rate: 0.7 }); this.snd('hit_wood', { gain: 0.5, rate: 1.7 }); if (f) f.shake(0.07); this.flag(R.c.strings_flag, R.strings); if (!R.strings) this.flag(R.c.lost_flag); } if (e.type === 'done') { this.say('done', 2.2); this.snd('hit_wood', { at, gain: 1.3, rate: 0.5 }); if (R.c.done_counter) this.g.runner.ctx.counters.set(R.c.done_counter, (this.g.runner.ctx.counters.get(R.c.done_counter) || 0) + 1); }
  }
  // the red edge of the picture on the side he comes from: + is to the left of the way
  warn(side, s = 0) { if (!this.edge) { if (typeof document === 'undefined' || !document.head) return; this.edge = document.createElement('div'); this.g.hud.top.parentNode.appendChild(this.edge); } this.edge.className = side ? 'e11-side ' + (side > 0 ? 'l' : 'r') : 'e11-side'; clearTimeout(this.edgeT); if (side) this.edgeT = setTimeout(() => { this.edge.className = 'e11-side'; }, s * 1000); }
  // where everybody stands now
  bodies(dt) {
    const R = this.R, F = R.F, g = this.g, hero = F.hero; F.cars.forEach((c, i) => {
      const far = Math.abs(c.s - hero.s), gone = c.state === 'out' && c.v < 0.2 && (c.stood = (c.stood || 0) + dt) > 9 && far > 30; if (gone) c.state = 'gone'; if (c.stop !== undefined && c.state === 'broken') c.l += clamp(c.stop - c.l, -2 * dt, 2 * dt);
      const p = this.at(c), f = R.T.at(c.s), yaw = Math.atan2(f.dx, f.dz) + c.yaw + (c.lean > 0 ? 0.03 * Math.sin(R.F.t * 30) : 0), lean = c.lean > 0 ? -0.07 * Math.sign(hero.l - c.l) : -clamp(c.push * 0.02, -0.08, 0.08); c.at = p; c.dir = yaw;
      const n = this.one(c.npc); R.teams.set(i, { show: c.state !== 'gone', x: p.x, y: p.y, z: p.z, yaw, v: c.v, tilt: lean, man: n ? false : undefined }); if (n) this.aboard(n, c, p, yaw);
    }); R.teams.tick(dt); this.show(R);
  }
  // one of the story's people stands in his car: on the shared team, not on one of his own (prop_looks.js rideRival would hang two whole horses on him)
  aboard(n, c, p, yaw) {
    if (!n.raceCar) { n.raceCar = new THREE.Group(); n.obj && n.obj.add(n.raceCar); } n.ai = () => true; const s = Math.sin(yaw), o = Math.cos(yaw); this.sys.upOn(n, V(p.x + s * 25, p.y, p.z + o * 25)); this.sys.moveThing(n, p.clone()); n.yaw = yaw; n.speed = 0; if (!n.e11 && this.g.acting) { n.e11 = true; this.g.acting.perform(n.id, 'drive', { loop: true }); }
  }
  off(n) { if (!n || !n.raceCar) return; n.ai = null; n.e11 = false; n.obj && n.obj.remove(n.raceCar); n.raceCar = null; if (n.raceLift && n.rig) { n.rig.root.position.y -= 0.74; n.raceLift = false; } n.faceTarget = null; if (this.g.acting && this.g.acting.release) try { this.g.acting.release(n); } catch { /* he stands as he is */ } }
  over() { this.badge(false); this.warn(0); }          // (systems.js endRace: the goal is over; the field drives on till a stage without one)
  dropField() {
    const R = this.R; if (!R) return; this.R = null; for (const c of R.F.cars) this.off(this.one(c.npc)); R.teams.drop(); for (const m of [R.sand, R.rail]) if (m) { this.g.root.remove(m); m.geometry.dispose(); m.material.dispose(); if (m.dispose) m.dispose(); } this.badge(false); this.warn(0);
  }
  // patches of soft sand, and the rope posts on both sides of the track
  sand(R) {
    const pos = [], ink = [], idx = []; for (const q of R.F.o.soft) { const b = pos.length / 3, N = 18, push = (s, l, a) => { const w = R.T.point(q.s + s, q.l + l), p = this.pt(w); pos.push(p.x, p.y + 0.05, p.z); ink.push(0.86, 0.74, 0.52, a); }; push(0, 0, 0.95); for (const [k, a] of [[0.72, 0.9], [1.12, 0]]) for (let i = 0; i < N; i++) { const t = i / N * 2 * Math.PI, r = q.r * k * (1 + 0.16 * Math.sin(t * 3 + q.s)); push(Math.cos(t) * r * 1.5, Math.sin(t) * r, a); } for (let i = 0; i < N; i++) { const j = (i + 1) % N; idx.push(b, b + 1 + i, b + 1 + j, b + 1 + i, b + 1 + N + i, b + 1 + j, b + 1 + j, b + 1 + N + i, b + 1 + N + j); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(ink, 4)); geo.setIndex(idx); geo.computeVertexNormals(); R.sand = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 1, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); R.sand.name = 'e11_sand'; R.sand.receiveShadow = true; this.g.root.add(R.sand);
  }
  rails(R) {
    const P = [], T = R.T, W = HALF + 1.1, post = (s, l, c) => { const q = this.pt(T.point(s, l)); part(P, new THREE.CylinderGeometry(0.05, 0.065, 1.15, 5), 0x6b4a2c, q.x, q.y + 0.55, q.z); part(P, new THREE.ConeGeometry(0.1, 0.16, 5), c, q.x, q.y + 1.2, q.z); return V(q.x, q.y + 1.0, q.z); }, rope = (a, b) => { const d = b.clone().sub(a), l = d.length(); if (l < 0.5) return; const g = new THREE.CylinderGeometry(0.016, 0.016, l, 3), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())), m = a.clone().add(b).multiplyScalar(0.5); part(P, g, 0xc9b58a, m.x, m.y - 0.1, m.z, e.x, e.y, e.z); };
    for (const [l, c, step] of [[W, 0xe2a72a, 11], [-W, 0xb8361f, 9]]) { const n = Math.round(T.L / step); let a = null, first = null; for (let i = 0; i < n; i++) { const b = post(i * T.L / n, l, c); if (a) rope(a, b); else first = b; a = b; } rope(a, first); }
    // the line: two tall posts, a string of cloths
    const a = this.pt(T.point(0, W + 0.7)), b = this.pt(T.point(0, -W - 0.7)); for (const q of [a, b]) part(P, new THREE.CylinderGeometry(0.1, 0.13, 6, 7), 0x6b4a2c, q.x, q.y + 3, q.z); const n = 22; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, q = a.clone().lerp(b, t); const tri = new THREE.BufferGeometry().setFromPoints([V(-0.3, 0, 0), V(0.3, 0, 0), V(0, -0.75, 0), V(0.3, 0, -0.01), V(-0.3, 0, -0.01), V(0, -0.75, -0.01)]); tri.computeVertexNormals(); part(P, tri, [0xb8361f, 0xe2a72a, 0xf2ead6][i % 3], q.x, q.y + 5.9 - 2.6 * t * (1 - t), q.z, 0, Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2, 0); }
    for (let i = 0; i < 16; i++) { const q = this.pt(T.point(i % 2 ? 0.35 : -0.35, (i - 7.5) * 1.1)), f = T.at(0); part(P, new THREE.BoxGeometry(1.1, 0.02, 0.7), i % 2 ? 0x2c2018 : 0xf2ead6, q.x, q.y + 0.03, q.z, 0, Math.atan2(f.dx, f.dz), 0); }
    R.rail = new THREE.Mesh(mergeGeometries(P), plainMat.clone()); R.rail.name = 'e11_rail'; this.g.root.add(R.rail);
  }
  badge(on) {
    if (!this.el) { if (!on || typeof document === 'undefined' || !document.head) return; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); this.el = document.createElement('div'); this.el.className = 'e11-badge'; this.g.hud.top.parentNode.appendChild(this.el); } this.el.classList.toggle('on', !!on && !(this.R && this.R.c.badge === false));
  }
  show(R) {
    if (!this.el || !this.sys.race) return; const F = R.F, c = R.c; let t; if (c.mode === 'hunt') t = `<s>${'♪ '.repeat(R.strings)}<u>${'♪ '.repeat(Math.max(0, (c.strings || 3) - R.strings))}</u></s>`; else { const p = F.place(), n = F.live().length + 1, bad = !c.last && p === n && n > 1; t = `<i>${word('place', this.lang)}</i><b>${p}</b><i>/ ${n}</i>${T_(R) ? `<i>· ${c.last ? word('last', this.lang) : word('round', this.lang, { n: c.round || 1, of: c.of || 1 })}</i>` : ''}`; this.el.classList.toggle('bad', bad); const left = R.to - F.hero.s; if (bad && left < 130 && left > 20 && !(R.said > 0) && R.t > 6) { R.said = 1; this.say('danger', 2.8); } } if (t !== this.was) this.el.innerHTML = this.was = t;
  }
  joyOf(R) { if (!this.crowds) return; const w = R.T.closed ? R.T.wrap(R.F.hero.s) : 0, d = R.T.closed ? Math.min(w, R.T.L - w) : 99; this.joy = d < 60 ? 1 : 0.35; }

  // ================================================================ people who look on
  people(c) {
    if (this.crowds && this.crowds.key === JSON.stringify(c)) return; this.dropCrowd(); const k = this.fame() / 10, [lo, hi] = c.n || [30, 110], n = Math.round((lo + (hi - lo) * k) * (RQ.phone ? 0.8 : 1)), at = []; let to = c.face && this.loc(c.face);
    if (c.where === 'ring') { const T = this.track(c), W = HALF + 3; for (let i = 0; at.length < n && i < n * 3; i++) { const u = rnd(i), near = i % 3 !== 2, s = near ? (T.L - 40 + u * 75) : u * T.L, l = near || rnd(i + 90) > 0.35 ? W + rnd(i + 31) * 7 : -W - 0.5 - rnd(i + 31) * 3, q = T.point(s, l), p = this.pt(q), f = T.at(s), sg = l > 0 ? -1 : 1; at.push({ x: p.x, y: p.y, z: p.z, yaw: Math.atan2(f.sx * sg, f.sz * sg) + (rnd(i + 7) - 0.5) * 0.7, child: rnd(i + 51) > 0.86 }); } }
    else for (const [l, m, r, sit] of c.where || []) { const o = this.loc(l); if (!o) continue; for (let i = 0; i < (c.fixed ? m : Math.round(m * (0.5 + k * 0.5))); i++) { const a = rnd(i * 3 + m) * 2 * Math.PI, d = r * Math.sqrt(rnd(i * 5 + m * 2)), p = this.g.onGround(V(o.x + Math.cos(a) * d, 0, o.z + Math.sin(a) * d)); at.push({ x: p.x, y: p.y, z: p.z, yaw: to ? Math.atan2(to.x - p.x, to.z - p.z) : a, sit: !!sit, child: rnd(i + 51) > 0.9 }); } }
    if (c.where === 'ring' && c.wall) { const T = this.track(c), w = c.wall; for (let i = 0; i < w.n; i++) { const s = w.from + (w.to - w.from) * (i + 0.5) / w.n + rnd(i) * 1.4, f = T.at(s), p = this.pt(T.point(s, w.l)); at.push({ x: p.x, y: p.y + w.h - 0.4, z: p.z, yaw: Math.atan2(-f.sx, -f.sz) + (rnd(i + 3) - 0.5) * 0.5, sit: true, child: true }); } }
    if (!at.length) return; this.crowds = new Crowd(this.g, at, { dark: c.dark, dim: c.dim }); this.crowds.key = JSON.stringify(c); this.joy = c.joy || 0; if (c.counter) { this.crowds.show(0); this.crowds.by = c.counter; this.crowds.each = c.each || 6; this.crowds.now = c.from || 0; this.crowds.from = c.from || 0; }
  }
  dropCrowd() { if (this.crowds) this.crowds.drop(); this.crowds = null; }

  // ================================================================ the flame
  flame(dt) {
    const F = this.Fl, g = this.g, h = g.heroF0(), yaw = g.state.yaw, v = g.state.speed || 0; if (!F.mesh) { const P = []; part(P, new THREE.SphereGeometry(0.07, 8, 4, 0, 6.3, 1.5, 1.6), 0x9a5b3a, 0, 0, 0); F.mesh = new THREE.Group(); F.mesh.add(new THREE.Mesh(mergeGeometries(P), plainMat)); F.fire = new THREE.Mesh(new THREE.SphereGeometry(0.035, 7, 6).scale(1, 2, 1).translate(0, 0.07, 0), new THREE.MeshBasicMaterial({ color: 0xffc766, transparent: true })); F.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffa94d, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); F.glow.position.y = 0.1; F.mesh.add(F.fire, F.glow); F.mesh.name = 'e11_flame'; g.root.add(F.mesh); F.was = h.clone(); }
    F.mesh.visible = !g.cine; const s = Math.sin(yaw), c = Math.cos(yaw); F.mesh.position.set(h.x + s * 0.42 - c * 0.12, h.y + 1.18, h.z + c * 0.42 + s * 0.12); if (this.quiet()) return; F.t += dt; F.s += Math.hypot(h.x - F.was.x, h.z - F.was.z); F.was.copy(h);
    const easy = this.hard() === 0 ? 1.6 : this.hard() === 2 ? 0.8 : 1;
    if (F.lit) {
      if (F.warn > 0) { F.warn -= dt; if (F.warn <= 0) F.blow = 1.7; } else if (F.blow > 0) { F.blow -= dt; if (v > 0.7) F.k -= dt * 0.95 / easy; if (F.blow <= 0) { F.next = 3.4 + 2.6 * rnd(Math.floor(F.t)); } } else { F.next -= dt * (v > 0.5 ? 1 : 0.25); F.k = Math.min(1, F.k + dt * 0.5); if (F.next <= 0) { F.warn = 0.95 * easy; this.n.gusts++; this.snd('arrow_whoosh', { gain: 0.5, rate: 0.42 }); this.snd('arrow_whoosh', { gain: 0.3, rate: 0.3, delay: 0.25 }); this.say('gust', 1.5); } }
      if (F.c.dies_at && !F.died && F.s > F.c.dies_at) { F.died = true; F.k = 0; } if (F.k <= 0) { F.lit = false; F.k = 0; if (!F.died || F.scripted) this.flag(F.c.out_flag); F.scripted = true; this.say('flame_out', 3); this.snd('splash', { gain: 0.12, rate: 2.2 }); if (F.died && F.c.conversation && !F.told) { F.told = true; this.talk(F.c.conversation); } }
    } else for (const l of F.c.lamps || []) { const p = this.loc(l); if (p && Math.hypot(p.x - h.x, p.z - h.z) < 2.6) { F.lit = true; F.k = 1; F.next = 5; F.warn = F.blow = 0; this.say('lit', 1.6); audio.ui('pickup'); break; } }
    const b = F.warn > 0 ? 0.5 : F.blow > 0 ? 1 : 0, w = F.k * (1 - 0.35 * b * Math.abs(Math.sin(F.t * 17))) * (1 + 0.1 * Math.sin(F.t * 9)); F.fire.visible = F.glow.visible = F.lit; F.fire.scale.set(1, 0.5 + w, 1); F.fire.rotation.z = -b * (v > 0.7 ? 0.9 : 0.35) * (0.7 + 0.3 * Math.sin(F.t * 13)); F.glow.scale.setScalar(0.5 + 1.7 * w);
  }
  dropFlame() { const F = this.Fl; if (!F) return; if (F.mesh) { this.g.root.remove(F.mesh); F.mesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== plainMat) o.material.dispose(); }); } this.Fl = null; }

  // ================================================================ the wheel he rolls
  wheel(dt) {
    const W = this.Wh, g = this.g, h = g.heroF0(), v = Math.min(g.state.speed || 0, 5), yaw = g.state.yaw; if (!W.mesh) { const P = []; part(P, new THREE.TorusGeometry(0.58, 0.05, 6, 26), 0x4a321e, 0, 0, 0); part(P, new THREE.CylinderGeometry(0.1, 0.1, 0.26, 9), 0x6b4a2c, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 6; i++) part(P, new THREE.CylinderGeometry(0.021, 0.021, 1.12, 5), 0x8a6a44, 0, 0, 0, 0, 0, i * Math.PI / 6); W.mesh = new THREE.Mesh(mergeGeometries(P).rotateY(Math.PI / 2), plainMat); W.mesh.castShadow = true; W.mesh.name = 'e11_wheel'; W.hold = new THREE.Group(); W.hold.rotation.order = 'YXZ'; W.hold.add(W.mesh); g.root.add(W.hold); W.yaw = yaw; }
    W.hold.visible = !g.cine; if (this.quiet()) return; const d = turnBy(yaw, W.yaw), rate = Math.abs(d) / Math.max(dt, 1e-3); W.yaw += clamp(d, -4 * dt, 4 * dt);
    if (W.down > 0) { W.down -= dt; g.state.speed = Math.min(g.state.speed || 0, 0.6); W.tilt += ((W.down > 0.6 ? 1.35 * W.side : 0) - W.tilt) * Math.min(1, dt * 7); } else {
      // (it leans out of a hard turn, and falls when he runs round a corner)
      const push = v > 1.2 ? Math.sign(d) * Math.min(1, rate / 3.2) * (v / 4.2) * 1.5 : 0; W.lean = (W.lean || 0) + (push - (W.lean || 0)) * Math.min(1, dt * 2.2); W.tilt = W.lean * 0.55 + 0.05 * Math.sin(g.simT * 6) * (v > 0.3 ? 1 : 0.4); if (Math.abs(W.lean) > (this.hard() === 0 ? 1.15 : 0.85)) { W.down = 1.7; W.side = Math.sign(W.lean); W.lean = 0; this.n.falls++; this.flag(W.c.fell_flag); this.say('fell', 2); this.snd('hit_wood', { gain: 1, rate: 0.7 }); this.snd('hit_ground', { gain: 0.8, delay: 0.1 }); }
      W.spin += v * dt / 0.6; if (v > 1 && Math.floor(W.spin / 3.1) !== W.k) { W.k = Math.floor(W.spin / 3.1); this.snd('hit_wood', { gain: 0.16, rate: 0.6 + 0.2 * rnd(W.k) }); }
    }
    W.hold.position.set(h.x + Math.sin(W.yaw) * 0.95, h.y + 0.62 - 0.42 * Math.min(1, Math.abs(W.tilt) / 1.35), h.z + Math.cos(W.yaw) * 0.95); W.hold.rotation.set(0, W.yaw, W.tilt); W.mesh.rotation.x = W.spin;
  }
  dropWheel() { const W = this.Wh; if (!W) return; if (W.hold) { this.g.root.remove(W.hold); W.mesh.geometry.dispose(); } this.Wh = null; }

  update(dt) {
    this.grey(); if (!(this.R || this.Fl || this.Wh || this.crowds || this.Go) || !(dt > 0)) return; dt = Math.min(dt, 0.1); if (this.Go) this.going(dt); if (this.R && !(this.sys.race && this.sys.race.field)) this.coast(dt); if (this.Fl) this.flame(dt); if (this.Wh) this.wheel(dt);
    if (this.crowds) { const C = this.crowds, x = this.g.runner && this.g.runner.ctx; if (C.by && x) { const n = C.from + (x.counters.get(C.by) || 0) * C.each; C.now += clamp(n - C.now, 0, dt * 5); C.show(C.now); } C.tick(dt, this.joy || 0); }
  }
  // on the way: a word after so many metres; an old knee wants it slow; the drums of the young ones
  going(dt) {
    const G = this.Go, h = this.g.heroF0(); if (this.quiet()) return; if (G.was) G.m += Math.min(4, Math.hypot(h.x - G.was.x, h.z - G.was.z)); G.was = h.clone(); while (G.i < G.talk.length && G.m >= G.talk[G.i][0]) this.talk(G.talk[G.i++][1]);
    const car = G.slow && this.car(); if (car && car.speed > G.slow) car.speed = Math.max(G.slow, car.speed - 6 * dt); if (G.drums) { G.t -= dt; if (G.t <= 0) { G.t = 0.52; G.k = (G.k || 0) + 1; if (G.k % 8 < 6) this.snd(G.k % 2 ? 'dhol_dagga' : 'dhol_tilli', { gain: 0.34, ref: 20 }); } }
  }
  // thirty-six years after the first race: the hair of the two old drivers is grey (as in the picture of the ending, which comes right after)
  grey() {
    if (this.greyAt > performance.now()) return; this.greyAt = performance.now() + 400; const d = this.g.def, mine = !!d && MINE.test(d.id) && this.g.runner && this.g.runner.state !== 'idle', G = this.greys || (this.greys = new Map()); if (!mine && !G.size) return; const want = []; if (mine) { const h = this.g.c.hero && this.g.c.hero.rig; if (h) want.push(h); for (const id of OLD) { const n = this.one(id); if (n && n.rig) want.push(n.rig); } }
    for (const [r, q] of G) if (!want.includes(r)) { for (const [o, m, geo] of q.was) { o.material = m; o.geometry = geo; delete o.userData.grey; } for (const x of q.own) if (x.dispose) x.dispose(); G.delete(r); }
    for (const r of want) { let n = 0; r.root.traverse((o) => { if (o.isMesh) n++; }); const q = G.get(r); if (q && q.n === n && q.far === (r.far && r.far.mesh)) continue; const was = q ? q.was : []; if (!q) r.root.traverse((o) => { if (o.isMesh) was.push([o, o.material, o.geometry]); }); if (r.far && r.far.mesh && !was.some((w) => w[0] === r.far.mesh)) was.push([r.far.mesh, r.far.mesh.material, r.far.mesh.geometry]); const own = q ? q.own : []; try { greyHair(r, own); } catch { /* black hair, then */ } G.set(r, { n, far: r.far && r.far.mesh, was, own }); }
  }
  // between two goals the others drive on (and come to a stand when the race is over)
  coast(dt) { const R = this.R; if (this.quiet()) { this.bodies(0); return; } const h = this.car(), F = R.F; if (h) { const p = h.pos.clone().sub(this.g.root.position); F.see(p.x, p.z, h.yaw, h.speed); } if (R.ends) for (const c of F.cars) { c.v = Math.max(0, c.v - 3 * dt); c.s += c.v * dt; } else { F.step(dt); F.take(); if (h) this.pushed(h, F.hero, dt); } this.bodies(dt); }
  // where a hand that plays fairly would steer now: along the track, round whoever is slower before him, and into the car of him who reaches for the lute (the test's robot, autopilot.js)
  robotAim() {
    const R = this.R; if (!R) return null; const F = R.F, H = F.hero, W = F.o.half - 2, c = F.cars.find((x) => x.grab > 0.45), b = F.cars.filter((x) => x.state !== 'gone' && x.s > H.s + 3 && x.s < H.s + 16 && Math.abs(x.l - H.l) < 2.6 && x.v < H.v + 0.5)[0], k = R.T.closed && Math.abs(R.T.bend(H.s, 14)) > 0.02; let l = c ? c.l + 2 * Math.sign(c.l - H.l) : b ? b.l + (b.l > 0 ? -3.4 : 3.4) : H.l * 0.8 - (k ? 0.2 : 0); if (k && !c) l = clamp(l, -4, 1); return this.pt(R.T.point(H.s + (c ? 8 : 10 + H.v * 0.7), clamp(l, -W, W)));
  }
  testApi() {
    const R = this.R; return { race: R ? { s: +R.F.hero.s.toFixed(1), l: +R.F.hero.l.toFixed(1), v: +R.F.hero.v.toFixed(1), place: R.F.place(), of: R.F.live().length + 1, to: +R.to.toFixed(0), L: +R.T.L.toFixed(1), done: !!R.done, gone: R.gone.slice(), strings: R.strings, hold: +(R.hold || 0).toFixed(1), cars: R.F.cars.map((c) => ({ id: c.id, s: +c.s.toFixed(1), l: +c.l.toFixed(1), v: +c.v.toFixed(1), state: c.state })), horses: R.teams.horses.length, men: !!R.teams.men, why: R.teams.why || null } : null, flame: this.Fl ? { lit: this.Fl.lit, k: +this.Fl.k.toFixed(2), blow: this.Fl.blow > 0 || this.Fl.warn > 0 } : null, wheel: this.Wh ? { down: this.Wh.down > 0 } : null, crowd: this.crowds ? this.crowds.mesh.count : 0, n: { ...this.n } };
  }
}
const T_ = (R) => R.T.closed;
let glow = null; function glowTex() { if (glow) return glow; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.25, 'rgba(255,255,255,0.32)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (glow = new THREE.CanvasTexture(c)); }
export { Track, ring, road };
