// The life after one of the fourteen endings (docs/design/28-endings.md part 4, E15).  The data is game/world/afterwards.json (home, dress, who stands
// where, what has grown, the work of the day, the way back out of the four dark endings), the words are in afterwards_words.js.
//   - Whose it is: the hero played now, by his own flag ending.sainik / .bhanu / .vasanti (the id of a door).  A save that was finished with one of the
//     first four endings has only the flag `ending`: nothing here happens, the quiet world after the war stays as it was (endcards.js).
//   - Once, as soon as the ending is over: a dark moment, and he wakes at his home at its hour; the card says where (flag after.<id>.home).
//   - Afterwards his cloth and his grey hair (put on again when his body is changed; taken off when the story goes back to before the end), the
//     persons (there while he is within 110 m, as the wandering suta: tales.js), the work of the day, the way back.
// It never stands in the way: while a mission, a job, a scene or a talk runs nobody and nothing of this is there, and no step is open.
// All that is kept are flags, so they are in the save: after.<id>.home | day (of the last work done) | n (days of work) | back (steps of the way back)
import * as THREE from 'three';
import { inHours } from './mission.js';
import { NAMES } from './text.js';
import { AW, AU, ASKS, AFTER_NAMES } from './afterwards_words.js';
import { registerBlipKind } from '../ui/radar_kinds.js';
import { awayFromStalls, townAt } from './jobpost.js';
import { dyeRig } from './dye.js';
import { greyHair } from './ending_scene.js';
import { smallCss } from './smallgames/index.js';
import { darkUntil } from './dark.js';
import { spoken } from '../audio/spoken.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rad = Math.PI / 180;
export const NEAR_M = 110, FAR_M = 150, TALK_M = 3, STEP_M = 3.2, HOME_M = 2.4;
const SAY_S = [38, 70], FIRST_S = [5, 9], MOVE_MS = 9000, FIGHT_AWAY_M = 70;
export const FLAG_OF = { p_sainik: 'ending.sainik', p_bhanu: 'ending.bhanu', p_vasanti: 'ending.vasanti' };
for (const [k, v] of Object.entries(AFTER_NAMES)) NAMES[k] = NAMES[k] || v;
const GOLD = /^(armlet|bracer|bangle|ring|necklace|pendant|earring|kirita|mukuta|crown)/i;
registerBlipKind('after_home', { shape: 'square', color: '#d9b36a', ink: '#3a2614', letter: 'H', size: 11, edge: false, label: { en: AU.home[0], hi: AU.home[1] } });
registerBlipKind('after_work', { shape: 'square', color: '#9fc08a', ink: '#1f3016', letter: 'W', size: 12, edge: false, label: { en: AU.work[0], hi: AU.work[1] } });
registerBlipKind('after_back', { shape: 'square', color: '#f0e6c8', ink: '#5a2a10', letter: '✦', size: 13, edge: false, label: { en: AU.back[0], hi: AU.back[1] } });

// ---------------------------------------------------------------- the rules, pure (test_afterwards.mjs)
// whose life goes on how: the id of the ending of the hero who is played, or null
export const lifeOf = (get, hero, D) => { const id = get(FLAG_OF[hero]); return D && D.lives[id] && D.lives[id].hero === hero ? id : null; };
// is the way back out of this (dark) ending gone to its end
export const isBack = (L, get, id) => !!(L.back && (Number(get(`after.${id}.back`)) || 0) >= L.back.length);
const holds = (c, get) => Object.entries(c || {}).every(([f, v]) => (v === true ? [true, 'true', 1].includes(get(f)) : get(f) === v)), none = (c, get) => !Object.keys(c || {}).some((f) => holds({ [f]: c[f] }, get));
// does this person stand there now (who died in this game does not)
export function stands(L, p, get, id, hour) {
  const back = isBack(L, get, id); if (p.only && (p.only === 'after') !== back) return false;
  if (p.until != null && (Number(get(`after.${id}.back`)) || 0) >= p.until) return false;
  return holds(p.if, get) && none(p.not, get) && (!p.hours || inHours(hour, p.hours[0], p.hours[1]));
}
// the work there is now: that of the days before, or after, the way back; and today's list of steps
export function workOf(L, get, id) { const back = isBack(L, get, id), W = back && L.later ? L.later : L.work; return !W || (W.only === 'before' && back) ? null : { W, later: W === L.later }; }
export const turnOf = (W, n) => n % W.days.length;
// what a day's work pays: `less` for each one she has let go
export const payOf = (L, W, get, id) => Math.max(0, (W.pay || 0) - (W.less || 0) * (Number(get(`after.${id}.back`)) || 0));

export class Afterwards {
  constructor(g, cards) {
    this.g = g; this.cards = cards; this.D = null; this.id = null; this.acc = 0; this.folk = new Map(); this.things = new Map(); this.step = 0; this.stepDay = null; this.log = []; this.spots = new Map(); this.sayAt = null; this.turn = 0; this.stats = { moves: 0, works: 0, backs: 0, said: 0 };
    g.bus.on('MissionStarted', () => this.clear()); g.bus.on('HeroChanged', () => { this.clear(); this.acc = 1; });
    g.bus.on('MinigameResult', (e) => { if (this.play && e.objectiveId === 'after_work') { const p = this.play; this.play = null; if (e.success) this.stepDone(p); else this.g.hud.toast(this.u('again'), 2.5); } });
  }
  get = (f) => this.g.flags.get(f);
  get lang() { return this.g.hud.lang === 'hi' ? 1 : 0; }
  tx(pair) { return pair ? pair[this.lang] : ''; }
  u(k) { return this.tx(AU[k]); }
  get L() { return this.id ? this.D.lives[this.id] : null; }
  get w() { return AW[this.id]; }
  n(k) { return Number(this.get(`after.${this.id}.${k}`)) || 0; }
  set(k, v) { this.g.flags.set(`after.${this.id}.${k}`, v); }
  // how much of the grey light and the empty streets is left (endcards.js): 1 after the old endings
  share() { const L = this.L; if (!L) return { mood: 1, quiet: null }; const back = isBack(L, this.get, this.id); return { mood: L.mood * (back ? 0.5 : 1), quiet: L.quiet * (back ? 0.5 : 1) }; }

  // ------------------------------------------------------------ each logic step (endcards.js)
  tick(dt) {
    if (this.fight) this.fighting(dt);
    this.acc += dt; if (this.acc < 0.5) return; const d = Math.min(1, this.acc); this.acc = 0; const g = this.g, hero = (g.heroes && g.heroes.active) || 'p_sainik';
    if (!this.get(FLAG_OF[hero])) { if (this.id) this.leave(); return; }
    if (!this.D) { this.read(); return; }
    const id = lifeOf(this.get, hero, this.D); if (id !== this.id) { this.leave(); this.id = id; if (id) { this.log.push('life after ' + id); this.cards.applyAfter(); this.greet = !!this.get(`after.${id}.home`); } } if (!id) return;
    if (g.endingRunning || g.coldOpen || this.cards.menus()) { this.clear(); return; }
    this.dress();
    if (g.runner.busy || this.moving) { this.clear(); return; }
    if (!this.get(`after.${id}.home`)) { if (this.cards.quiet()) this.goHome(); return; }
    if (this.greet && this.cards.quiet()) { this.greet = false; this.cards.lifeCard(this.tx(this.w.place), this.u('later'), this.afterLine(id)); }          // (a game that was loaded)
    this.people(); this.grown(); this.work(); this.street(d);
  }
  read() { if (this.reading) return; this.reading = true; fetch('assets/game/world/afterwards.json').then((r) => (r.ok ? r.json() : null)).then((D) => { this.D = D; this.reading = !D; }).catch(() => { this.reading = false; }); }
  blocked() { const g = this.g; return g.runner.busy || g.inputLocked() || g.endingRunning || g.coldOpen || g.cine || !!this.moving || !!(g.jobs && g.jobs.run) || !!(g.campaign && g.campaign.live && g.campaign.live.started) || !!(g.sys.mg); }
  // all that stands there goes (a mission begins, another hero, a load)
  clear() {
    for (const k of [...this.folk.keys()]) this.drop(k); for (const k of [...this.things.keys()]) this.dropThing(k); this.blip('home'); this.blip('work'); this.blip('back'); this.near = null; this.closeAsk();
    if (this.fight) { for (const n of this.fight.foes) if (!n.gone) this.g.leavers.retire(n.id); this.fight = null; } if (this.play) { this.play = null; const m = this.g.sys.mg; if (m && m.objectiveId === 'after_work') this.g.sys.leaveMinigame(); }
  }
  leave() { this.clear(); this.undress(); this.id = null; this.spots.clear(); this.step = 0; this.stepDay = null; this.sayAt = null; this.greet = false; this.cards.applyAfter(); }
  reset() { this.leave(); this.log = []; }

  // ------------------------------------------------------------ places
  km(at, room) {
    const g = this.g, id = at[0] === 'home' ? this.L.home.at[0] : at[0], raw = g.rawLocation(id, 0) ?? g.sys.rawPlace(id); if (!raw) return null; let e = at[1], n = at[2];
    if (at[0] === 'home') { e += this.L.home.at[1]; n += this.L.home.at[2]; }
    if (room) { const a = ((g.locs.get(id) || {}).set_turn || 0) * rad, [x, z] = room; e += x * Math.cos(a) + z * Math.sin(a); n -= z * Math.cos(a) - x * Math.sin(a); }
    return { x: raw.x + e / 1000, y: raw.y + n / 1000 };
  }
  // the open spot near it (mission's frame), looked for again when the town's walls have come in, as the wandering suta's (tales.js)
  spot(key, at, r = 6, room = 0.9) {
    const g = this.g, k = this.km(at); if (!k) return null; const p = g.kmToF0(k), town = townAt(g, p), eb = !!(g.economy && g.economy.built), S = this.spots.get(key);
    if (S && S.km.x === k.x && S.km.y === k.y && town <= S.town && S.eb === eb) return S;
    const q = awayFromStalls(g, g.onGround(g.free(p, r, room))); let n = 0;          // (two of them on one spot: the second a step on)
    while (n < 8 && [...this.spots].some(([o, s]) => o !== key && !/^(step|back)/.test(o) && !/^(step|back)/.test(key) && flatD(g.kmToF0(s.at), q) < 1.1)) { const a = n++ * 0.8; q.copy(g.onGround(g.free(p.clone().add(V(Math.cos(a) * (1.5 + n * 0.3), 0, Math.sin(a) * (1.5 + n * 0.3))), 4, 0.6))); }
    const s = { km: k, at: g.f0ToKm(q), town, eb, moved: !!S }; this.spots.set(key, s); return s;
  }
  f0(s) { return this.g.onGround(this.g.kmToF0(s.at)); }
  blip(k, s, label) { const hud = this.g.hud, id = 'after:' + k; if (s) hud.setBlip(id, { pos: { x: s.at.x, y: s.at.y }, kind: 'after_' + k, label }); else if (hud.blips.has(id)) hud.clearBlip(id); }

  // ------------------------------------------------------------ the first morning: he wakes at home
  goHome() {
    const g = this.g, H = this.L.home, id = this.id, k = this.km(H.at, H.room); if (!k) { this.set('home', true); return; } this.stats.moves++; this.log.push('wakes at home');
    const there = (async () => {
      await new Promise((r) => setTimeout(r, 300)); const yaw = Math.PI - H.deg * rad, put = () => { const p = g.kmToF0(k); g.placeHero(g.onGround(g.free(p, H.room ? 2.5 : 8, H.room ? 0.5 : 0.9)), yaw); };
      const h = g.c.heroControls; if (h && h.mount && h.mount.riding) h.mount.dismount(true);
      g.placeHero(g.kmToF0(k), yaw); if (g.heroes && g.heroes.ground) await Promise.race([g.heroes.ground(k.x, k.y), new Promise((r) => setTimeout(r, MOVE_MS - 1500))]).catch(() => {});
      if (this.id !== id || g.runner.busy) return; if (g.places && g.places.ensure) g.places.ensure(k, 60); put(); this.sleepTo(H.hour); this.set('home', true);
    })();
    this.moving = darkUntil(g, there, MOVE_MS).then(() => { this.moving = null; this.acc = 1; if (this.id === id && this.get(`after.${id}.home`)) { this.sayAt = null; this.cards.lifeCard(this.tx(this.w.place), this.u('later'), this.afterLine(id)); const ui = g.heroes && g.heroes.ui; if (ui && ui.autosave) ui.autosave(); } }, () => { this.moving = null; });
  }
  // one line of endings.json about this life; after the way back another one (the page of endings says it too)
  afterLine(id) {
    const L = this.D && this.D.lives[id]; if (L && L.back && isBack(L, this.get, id)) return this.u(L.hero === 'p_vasanti' ? 'openedF' : 'opened');
    const d = (((this.g.campaign && this.g.campaign.doors && this.g.campaign.doors.E.doors) || []).find((x) => x.id === id) || {}).after; return d ? (this.lang ? d.hi : d.en) : '';
  }
  // the clock goes on to this hour: the next one that comes
  sleepTo(h) { const g = this.g; if ((g.hour ?? 12) >= h - 0.1) { if (g.sys.restDay) g.sys.restDay(); } g.setHour(h); if (g.campaign && g.campaign.timePassed) g.campaign.timePassed(); this.stepDay = null; }

  // ------------------------------------------------------------ what he wears
  // His body's own pieces are kept: each mesh with its stuff, shape and place, and put back when the story goes back to before the end.
  dress() {
    const rig = this.g.c.hero && this.g.c.hero.rig, X = this.L.dress; if (!rig || !rig.root || !X || (this.worn && this.worn.rig === rig && this.worn.id === this.id)) return; this.undress();
    const kept = [], own = [], dyed = new Map(); rig.root.traverse((o) => { if (o.isMesh && !o.userData.joined) kept.push([o, o.material, o.geometry, o.parent, o.userData.grey]); });
    for (const [o, m] of kept) if (o.name !== 'far_body') { const one = (q) => { if (!q || !q.color || !X.dye[String(q.name || '').replace(/_(glb|game)/g, '').replace(/\.\d+$/, '').replace(/_mat$/, '')]) return q; if (!dyed.has(q)) { const c = q.clone(); c.onBeforeCompile = q.onBeforeCompile; c.customProgramCacheKey = q.customProgramCacheKey; dyed.set(q, c); own.push(c); } return dyed.get(q); }; o.material = Array.isArray(m) ? m.map(one) : one(m); }
    dyeRig(rig, X.dye); if (X.old) greyHair(rig, own); if (X.bare) for (const [o] of kept) if (GOLD.test((o.userData && o.userData.name) || o.name || '') && o.parent) o.parent.remove(o);          // (his weapons stay: he may still need them)
    this.worn = { rig, id: this.id, kept, own }; this.log.push('dressed');
  }
  undress() {
    const W = this.worn; if (!W) return; this.worn = null; for (const [o, m, geo, p, grey] of W.kept) { o.material = m; o.geometry = geo; if (grey) o.userData.grey = grey; else delete o.userData.grey; if (p && o.parent !== p) p.add(o); } for (const m of W.own) m.dispose();
  }

  // ------------------------------------------------------------ who stands where
  people() {
    const g = this.g, me = g.heroF0(), L = this.L, hour = g.hour ?? 12; let best = null, bd = TALK_M;
    for (const p of L.people) {
      const on = stands(L, p, this.get, this.id, hour), F = this.folk.get(p.id); if (F && F.n.gone) { this.folk.delete(p.id); continue; }
      if (!on) { if (F) { this.folk.delete(p.id); if (F.n.task === 'follow_player') F.n.task = null; g.leavers.retire(F.n.id); } continue; }
      if (F) {
        const S = F.with ? null : this.spot('p_' + p.id, p.at, 5, 0.7); if (S && S.moved) { S.moved = false; g.placeNpc(F.n, this.f0(S)); F.n.home = F.n.pos.clone(); }
        const d = flatD(F.n.pos, me); if (d > FAR_M) { this.drop(p.id); continue; } if (p.old && !F.grey && F.n.rig) { F.grey = []; greyHair(F.n.rig, F.grey); } if (!F.acted && F.n.loaded) { F.acted = true; if (p.act && !p.follows) g.acting.perform(F.n.id, p.act, { loop: true }); }
        if (!p.mute && d < bd && !this.talking) { bd = d; best = p; } continue;
      }
      if (p.hero === undefined && [...g.npcs.values()].some((n) => n.npcId === p.npc && !n.gone && !/^npc_p_/.test(p.npc))) continue;          // (he is here already, in a side job of his: nobody stands twice)
      const S = p.follows ? null : this.spot('p_' + p.id, p.at, 5, 0.7), at = p.follows ? g.onGround(g.free(me.clone().add(V(-2.2, 0, 1.6)), 4, 0.5)) : S && this.f0(S); if (!at || flatD(at, me) > NEAR_M || (p.follows && this.blocked())) continue;
      if (!p.follows && flatD(at, me) < 0.9) continue;          // (the hero stands on his spot)
      this.put(p, at);
    }
    this.person = best;
    // (who walks with him says something now and then, and stands again at the steps when he has lost him)
    for (const F of this.folk.values()) if (F.with && flatD(F.n.pos, me) > 60) { F.n.task = null; F.with = false; }
  }
  put(p, at) {
    const g = this.g, fig = g.heroes && g.heroes.figures, who = (p.npc.match(/^npc_(p_\w+)$/) || [])[1]; if (who && fig && fig.has(who)) { g.despawnNpc(fig.get(who)); fig.delete(who); }
    let id; try { id = g.spawnNpc({ npcId: p.npc, model: p.model, char: p.char, location: null, entityId: `after_${p.id}_${g.nextId}` }); } catch { return; } const n = g.npcs.get(id); if (!n) return; n.after = p.id;
    g.placeNpc(n, at); n.home = at.clone(); const me = g.heroF0(); n.yaw = Math.atan2(me.x - at.x, me.z - at.z); n.obj.rotation.y = n.yaw; if (p.follows) n.task = 'follow_player'; this.folk.set(p.id, { n, p });
  }
  drop(k) { const F = this.folk.get(k); if (!F) return; this.folk.delete(k); for (const m of F.grey || []) m.dispose(); this.g.acting.stop && this.g.acting.stop(F.n.id); if (!F.n.gone) this.g.despawnNpc(F.n.id); }
  // out in a village, with nobody of the street about: one of these calls to him
  nearest(pos, range) { let best = null, bd = range; for (const { n, p } of this.folk.values()) { if (p.mute || n.gone || !n.loaded) continue; const d = flatD(this.g.sceneOf(n.pos), pos); if (d < bd) { bd = d; best = n; } } return best; }
  say(npc, pair) { this.g.hud.showSubtitle(npc, this.tx(pair), 4.5, { kind: 'after' }); this.stats.said++; this.log.push('says: ' + pair[0]); }
  lineOf(p) { const w = this.w, back = isBack(this.L, this.get, this.id); return (back && w.sayLater && w.sayLater[p.id]) || w.say[p.id]; }

  // ------------------------------------------------------------ what has grown
  grown() {
    const g = this.g, me = g.heroF0(), n = this.n('n'); (this.L.things || []).forEach((T, i) => {
      const have = this.things.get(i), S = n >= T.n ? this.spot('t_' + i, T.at, 9, /hut|chariot/.test(T.model) ? 3 : 1) : null, d = S ? flatD(g.kmToF0(S.at), me) : Infinity;
      if (have && (!S || S.moved || d > FAR_M || !g.props.has(have))) { this.dropThing(i); if (S) S.moved = false; } else if (!have && d < NEAR_M && d > 6) this.things.set(i, g.spawnProp(T.model, S.at, {}));
    });
  }
  dropThing(k) { const id = this.things.get(k); this.things.delete(k); if (this.g.props.has(id)) this.g.despawnProp(id); }

  // ------------------------------------------------------------ the work of the day, the way back, his bed
  today() { const o = workOf(this.L, this.get, this.id); if (!o) return null; const n = this.n('n'), i = turnOf(o.W, n); return { ...o, i, steps: o.W.days[i], words: (o.later ? this.w.laterWork : this.w.work), n }; }
  work() {
    const g = this.g, me = g.heroF0(), L = this.L, day = g.sys.day || 1, T = this.today(), worked = this.get(`after.${this.id}.day`) === day; if (this.stepDay !== day) { this.stepDay = day; if (!this.fight) this.step = 0; }
    this.near = null; const HS = L.home.room ? { at: this.km(L.home.at, L.home.room) } : this.spot('home', L.home.at); this.blip('home', HS, this.u('home'));
    if (HS && flatD(g.kmToF0(HS.at), me) < HOME_M) this.near = { kind: 'home' };
    if (T && !worked) { const s = T.steps[this.step], S = this.spot(`step_${T.later}_${T.i}_${this.step}`, s.at, 6, 1.1); this.blip('work', S, this.tx(T.words.title)); if (S && flatD(g.kmToF0(S.at), me) < STEP_M) this.near = { kind: 'work', s, S, text: T.words.days[T.i][this.step], T }; } else this.blip('work');
    const b = this.n('back'); if (L.back && b < L.back.length) { const s = L.back[b], S = this.spot('back_' + b, s.at, 6, 1.1); this.blip('back', S, this.tx(this.w.back.title)); if (S && flatD(g.kmToF0(S.at), me) < STEP_M) this.near = { kind: 'back', s, S, text: this.w.back.steps[b] }; } else this.blip('back');
    if (this.asking && flatD(this.asking.pos, me) > 6) this.closeAsk();
    if (this.play && !g.sys.mg) this.play = null;          // (he left the small game)
  }
  promptText() {
    if (!this.id || this.fight) return null; if (this.asking || this.play) return ''; if (this.blocked()) return null; const N = this.near;
    if (N && N.text) return this.tx(N.text[0]);
    if (this.person && this.folk.has(this.person.id)) { const F = this.folk.get(this.person.id), J = this.person.joins && F.told; return J ? `${this.u(F.with ? 'stay' : 'come')}: ${this.g.hud.name(this.person.npc)}` : `${this.u('talk')}: ${this.g.hud.name(this.person.npc)}`; }
    if (N) return this.u(this.L.home.hour > 12 ? 'rest' : 'sleep'); return null;
  }
  interact() {
    if (!this.id || this.blocked() || this.fight || this.asking) return false; const N = this.near, g = this.g, me = g.heroF0();
    if (N && N.text && flatD(g.kmToF0(N.S.at), me) < STEP_M + 1) { this.begin(N); return true; }
    const p = this.person, F = p && this.folk.get(p.id);
    if (F && !F.n.gone && flatD(F.n.pos, me) < TALK_M + 1) {
      F.n.lookUntil = performance.now() + 6000; if (p.joins && F.told) { F.with = !F.with; F.n.task = F.with ? 'follow_player' : null; if (F.with) g.acting.stop(F.n.id); else F.acted = false; this.log.push((F.with ? 'joins: ' : 'waits: ') + p.id); return true; }
      F.told = true; this.say(p.npc, this.lineOf(p)); return true;
    }
    if (N && N.kind === 'home') { g.fadeThen(() => { this.sleepTo(this.L.home.hour); const h = g.c.heroControls; if (h && h.heal) h.heal(100); }); this.log.push('slept'); return true; }
    return false;
  }
  begin(N) {
    const g = this.g, s = N.s, W = N.T && N.T.W; if (W && W.hours && !inHours(g.hour ?? 12, W.hours[0], W.hours[1])) { g.hud.toast(this.u('night'), 3); return; }
    if (s.ask) { this.ask(N, s.ask); return; }
    if (s.game) { const h = g.c.heroControls; if (h && h.input) h.input.stick.x = h.input.stick.y = 0; smallCss(); g.sys.hideMinigame(false); this.play = N; g.sys.openSmall({ minigame: s.game[0], objectiveId: 'after_work', params: { variant: s.game[1] || undefined, rounds: 2, need_wins: 1, difficulty: 'easy' }, optional: true }); const b = g.sys.small && g.sys.small.el && g.sys.small.el.querySelector('.sg-h b'); if (b) b.textContent = this.tx(N.text[0]); return; }
    if (s.fight) { this.startFight(N, s.fight); return; }
    this.stepDone(N);
  }
  // a small question with three answers; a wrong one: once more
  ask(N, key) {
    const A = ASKS[key], g = this.g, k = (this.n('n') + key.length) % 3, order = [0, 1, 2].map((i) => (i + k) % 3); this.asking = { N, pos: g.heroF0().clone() };
    g.hud.choices(order.map((i) => ({ id: String(i), label: this.tx(A.a[i]) })), (i) => { if (!this.asking) return; this.closeAsk(); if (i === '0') this.stepDone(N); else g.hud.toast(this.u('again'), 2.5); }, { q: this.tx(A.q) });
  }
  closeAsk() { if (!this.asking) return; this.asking = null; this.g.hud.choices(null); }
  back() { if (this.asking) { this.closeAsk(); return true; } return false; }
  stepDone(N) {
    const g = this.g, s = N.s; if (s.hour != null) { const h = g.hour ?? 12; g.fadeThen(() => { const to = s.hour === 1 ? (h + 1) % 24 : s.hour; if (to < h && g.sys.restDay && to < 12 && h > 12) { g.sys.restDay(); this.stepDay = g.sys.day; } g.setHour(to); }); }
    if (s.gift) this.gift(s.gift); g.hud.consequence(esc(this.tx(N.text[1])), 'info', 6); this.log.push('done: ' + N.text[1][0]);
    if (N.kind === 'back') {
      const b = this.n('back') + 1; this.set('back', b); if (b >= this.L.back.length) this.set('opened', true); this.stats.backs++; g.jobs.dharma(1, 'city_talks'); if (b >= this.L.back.length) { g.jobs.standing(3); this.cards.applyAfter(); this.sayAt = null; setTimeout(() => { if (this.id) this.cards.lifeCard(this.tx(this.w.place), this.u('back'), this.afterLine(this.id)); }, 4500); }
      this.near = null; this.acc = 1; return;
    }
    const T = N.T; this.step++; this.near = null; this.acc = 1; if (this.step < T.steps.length) return;
    // the day's work is done
    const W = T.W, pay = payOf(this.L, W, this.get, this.id), n = this.n('n') + 1; this.step = 0; this.set('n', n); this.set('day', g.sys.day || 1); this.stepDay = g.sys.day || 1; this.stats.works++;
    if (pay) g.jobs.earn(pay, this.tx(T.words.title)); if (W.dharma) g.jobs.dharma(W.dharma, 'city_talks'); if (W.standing) g.jobs.standing(W.standing); if (W.gift) this.gift(W.gift);
    const grow = !T.later && this.w.grow && this.w.grow[n]; if (grow) setTimeout(() => { if (this.id) g.hud.consequence(`<b>✦</b> ${esc(this.tx(grow))}`, 'info', 7); }, 3500); this.blip('work');
  }
  gift(item) { const h = this.g.c.heroControls; try { if (h && h.satchel) h.satchel.give(item, 1); else this.g.hub.inventory.give(item, 1); } catch { /* his bag is full */ } }
  // robbers at the gap of the widows' village: as on the road (encounters.js)
  startFight(N, k) {
    const g = this.g, at = this.f0(N.S), foes = []; for (let i = 0; i < k; i++) { const id = g.spawnNpc({ npcId: 'npc_x_enc_bandit', model: 'bandit', char: 'b_bandit', location: null, entityId: `after_foe_${g.nextId}` }), n = g.npcs.get(id); if (!n) continue; const p = g.onGround(g.free(at.clone().add(V(-16 - i * 2, 0, 3 - i * 5)), 6, 0.8)); g.placeNpc(n, p); n.home = p.clone(); n.hp = 60; n.task = 'fight_player'; foes.push(n); }
    this.fight = { N, foes, at }; g.hud.toast(this.u('fight'), 3);
  }
  fighting() {
    const F = this.fight, g = this.g, over = F.foes.every((n) => n.gone || n.down || n.dead || n.fled); if (!over && flatD(g.heroF0(), F.at) < FIGHT_AWAY_M && !g.failInfo && !(g.sys.heroHp <= 0)) return;
    this.fight = null; for (const n of F.foes) if (!n.gone) { n.task = null; setTimeout(() => { if (!n.gone) g.leavers.retire(n.id); }, over ? 9000 : 0); } if (over) this.stepDone(F.N); else g.hud.toast(this.u('lost'), 3);
  }

  // ------------------------------------------------------------ what they call in the street
  street(d) {
    if (this.sayAt == null) this.sayAt = rnd(...FIRST_S); this.sayAt -= d; if (this.sayAt > 0 || !this.cards.quiet() || spoken.holds()) return;
    const back = isBack(this.L, this.get, this.id), own = (back && this.w.later) || this.w.street, pair = this.turn % 2 === 0 ? own[Math.floor(this.turn / 2) % own.length] : null;
    if (this.cards.call(pair && this.tx(pair), 14)) { this.turn++; this.sayAt = rnd(...SAY_S); if (pair) { this.stats.said++; this.log.push('street: ' + pair[0]); } return; } this.sayAt = 3;
  }

  testApi() {
    const o = this, g = this.g;
    return {
      state: () => ({ id: o.id, loaded: !!o.D, moving: !!o.moving, hour: Math.round((g.hour ?? 0) * 10) / 10, day: g.sys.day, home: !!(o.id && o.get(`after.${o.id}.home`)), n: o.id ? o.n('n') : 0, back: o.id ? o.n('back') : 0, isBack: !!(o.id && isBack(o.L, o.get, o.id)), step: o.step, near: o.near && o.near.kind, prompt: o.promptText(), share: o.share(),
        people: [...o.folk.values()].map(({ n, p, with: w }) => ({ id: p.id, npc: n.npcId, char: n.charId || (n.spec && n.spec.char), loaded: !!n.loaded, seen: !!n.obj.visible, act: n.act ? n.act.id : null, task: n.task || null, with: !!w, at: g.f0ToKm(n.pos), d: Math.round(flatD(n.pos, g.heroF0()) * 10) / 10 })), things: [...o.things].map(([i, id]) => ({ i, model: o.L.things[i].model, on: g.props.has(id) })),
        blips: [...g.hud.blips].filter(([k]) => k.startsWith('after:')).map(([k, b]) => ({ id: k, x: b.pos.x, y: b.pos.y, label: b.label })), worn: o.worn ? { id: o.worn.id, n: o.worn.kept.length, own: o.worn.own.length } : null, fight: o.fight ? o.fight.foes.filter((n) => !n.down && !n.gone && !n.dead).length : 0, asking: !!o.asking, play: !!o.play, log: o.log.slice(-14), stats: o.stats }),
      // a test stands the hero at the step, at the way back, at his home or by a person
      goTo: (k) => { let p = null; if (k === 'home') p = g.kmToF0(o.km(o.L.home.at, o.L.home.room)); else if (k === 'work' || k === 'back') { const b = g.hud.blips.get('after:' + k); p = b && g.kmToF0(b.pos); } else { const F = o.folk.get(k); p = F && F.n.pos.clone().add(V(1.5, 0, 0.6)); } if (!p) return false; g.placeHero(g.onGround(g.free(p, 2, 0.4)), g.state.yaw); o.acc = 1; return true; },
      press: () => o.interact(), answer: (i) => { const b = g.hud.choiceBox.querySelector(`[data-choice="${i}"]`); if (b) b.click(); return !!b; }, win: () => { const m = g.sys.mg; if (!m || m.objectiveId !== 'after_work') return false; g.sys.finishMinigame(true); return true; },
      downFoes: () => { let k = 0; for (const n of o.fight ? o.fight.foes : []) if (!n.down && !n.gone) { g.sys.damage(n, 500, true, false); k++; } return k; }, call: () => { o.sayAt = 0; }, sleep: () => o.sleepTo(o.L.home.hour),
      end: (hero, id) => { g.flags.set('game.complete', true); g.flags.set('ending', id); g.flags.set(FLAG_OF[hero], id); o.acc = 1; }, line: (id) => o.afterLine(id),
    };
  }
}
const rnd = (a, b) => a + Math.random() * (b - a), esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
