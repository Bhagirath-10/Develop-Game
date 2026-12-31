// The fights of the big missions (docs/design/26-big-missions.md, N3, N5 and N7): what a mission file asks with plain params, made here.
//   defeat, params.hard_men   so many in all on Hard (mission.js menNow)
//   defeat, params.groups [{ count, from, after_s | after_felled }]   a fight in groups, from several sides.  Every man is one man: he goes
//              down once.  A group comes when its time is there (so many seconds after the one before it, or so many of all before it are
//              down), or a breath after everybody who came is down: the fight never stands still.  The men the file has put there are used
//              first (each in the group of his place); the rest are made as they are wanted, out of the player's sight, on the side of
//              `from`, on dry ground with a way to him, beside each other, and they run in.  A small phone has fewer at once, never fewer in all
//   defeat, params.quiet, alarm_flag   the men stand guard and have not seen him: each can be taken from behind.  One who sees him long
//              enough, or is struck and still stands, cries out: the flag is set and they fight.  Is the other way of the stage
//              (params.way) a fight too, this goal closes then and the other goes on
//   lure (reach_unseen params.lure, and every quiet goal)   a stone thrown near a guard (20 m) takes him off his place: he walks there,
//              looks round for some seconds, and goes back
// Nobody is waited for who cannot be reached: a man in the water, or one who does not get nearer for a while, comes anew from another
// side; the second time he has run away, and that counts.
import * as THREE from 'three';
import { RQ } from '../render/quality.js';
import { comes } from './foes_come.js';
import { oneMan } from './comings.js';
import { groupsOf, isQuiet } from './mission.js';
import { sideOf } from './goal_say.js';

const flat = (v) => new THREE.Vector3(v.x, 0, v.z), P = (d, k) => (d && d.params ? d.params[k] : undefined), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// how many of them stand at once: a phone of 2 to 4 GB has fewer
export const atOnce = () => (RQ.lite ? 5 : RQ.low ? 6 : RQ.phone ? 8 : 10);

const MANY = 6;                // so many in all: the men are the rank and file, felled in two or three blows each (tactics.js extra)
const BREATH_S = 3;            // everybody who came is down: the next group is there after so long, whatever its rule says
const STUCK_S = 14, WET_S = 3; // he gets no nearer, or stands in the water, for so long: he comes from somewhere else
const LACK_S = 4;              // no unseen place for a group for so long: it comes from the place it is named for
const WALL_S = 8;              // near him, but something stands between them for so long: the same
const NEAR_M = 14;             // nearer than this he is in the fight
const CRY_S = 0.6;             // struck and not down: so long till he cries out
export const HEARS_M = 20, LOOKS_S = 4, SIGHT_M = 24, SEES_S = 2.2;

export const WORDS = {
  en: { left: '# left', more: '# left, @ more coming', come: '# more!', come1: 'One more!', ahead: 'From in front!', left_: 'From your left!', right: 'From your right!', behind: 'From behind you!', unseen: 'Not seen', found: 'You were seen', seen: 'They see you! Fight!', stone: 'Pick up a stone. Throw it: he goes to look.', drawn: 'He goes to look. Now!' },
  hi: { left: '# बाकी', more: '# बाकी, @ और आएँगे', come: '# और आए!', come1: 'एक और आया!', ahead: 'सामने से!', left_: 'आपके बाएँ से!', right: 'आपके दाएँ से!', behind: 'आपके पीछे से!', unseen: 'किसी ने नहीं देखा', found: 'आप देख लिए गए', seen: 'उन्होंने देख लिया! लड़िए!', stone: 'पत्थर उठाइए और फेंकिए: वह देखने जाएगा।', drawn: 'वह देखने गया। अभी!' },
};
const word = (lang, k, n, m) => (WORDS[lang === 'hi' ? 'hi' : 'en'][k] || WORDS.en[k]).replace('#', n).replace('@', m);

export class Fights {
  constructor(sys) {
    this.s = sys; this.on = new Map(); this.lying = []; this.lures = new Map(); this.heard = new WeakSet(); this.log = []; this.made = 0; this.time = 0;
    const b = sys.g.bus, end = (e) => this.end(e.objectiveId); b.on('ObjectiveEnded', end); b.on('ObjectiveCompleted', end);
    b.on('NpcDown', (e) => this.fell(e)); const all = () => { for (const id of [...this.on.keys()]) this.end(id); this.lures.clear(); for (const x of this.lying) if (!x.gone) this.g.despawnNpc(x.id); this.lying = []; }; b.on('MissionEnded', all); b.on('MissionRetry', all); b.on('StageStarted', (e) => this.cleared(e));
  }
  // a stage that takes away the people of a fight before it takes away its own fallen too (at the great feast, days later, a guard of the store still lay in the drum)
  cleared(e) {
    const D = this.g.runner && this.g.runner.ctx && this.g.runner.ctx.def, s = D && D.stages.find((q) => q.id === e.stageId), off = new Set(((s && s.on_enter) || []).filter((a) => a.do === 'despawn').map((a) => a.id)); if (!off.size) return;
    this.lying = this.lying.filter((x) => { if (x.gone || !off.has(x.localId)) return !x.gone; this.g.despawnNpc(x.id); return false; });
  }
  get g() { return this.s.g; }
  get tac() { const h = this.g.c && this.g.c.heroControls; return (h && h.tactics) || null; }
  get lang() { const h = this.g.hud; return h && h.lang === 'hi' ? 'hi' : 'en'; }
  say(k, n, m, s = 2.4) { const h = this.g.hud, t = word(this.lang, k, n, m); this.log.push('say ' + word('en', k, n, m)); if (h && h.toast) h.toast(t, s); }
  mine(d) { return !!(groupsOf(d) || isQuiet(d)); }
  goal(id) { const c = this.s.ctx; return c ? c.runner.tracker.active.find((o) => o.def.id === id) || null : null; }
  // the other way of the stage that is a fight as well (params.way on both, one of them is enough)
  otherWay(d) {
    const c = this.s.ctx, st = c && c.stage; if (!st || st.complete_when !== 'any' || !P(d, 'way')) return null;
    return c.runner.tracker.active.find((o) => o.def !== d && o.state === 'active' && P(o.def, 'way') && P(o.def, 'way') !== P(d, 'way')) || null;
  }
  // the bodies of a goal: those the file has put there, and those made here (systems.js defeatEntities)
  men(d) { const F = this.on.get(d.id); return F ? F.men.map((m) => m.x).filter((x) => x && !x.gone) : null; }

  // ---------------------------------------------------------------- it begins (systems.js onObjective)
  begin(d) {
    if (!this.mine(d) || this.on.has(d.id)) return; const s = this.s, G = groupsOf(d);
    const bodies = s.entities(d.target).concat(...(Array.isArray(P(d, 'group')) ? P(d, 'group').map((t) => s.entities(t)) : [])).filter((x, i, a) => !s.isProp(x) && !x.gone && a.indexOf(x) === i);
    const list = G || [{ count: Math.max(d.count || 1, bodies.length || 1), from: d.location }], F = { d, quiet: isQuiet(d), men: [], t: 0, idle: 0, ready: false, groups: list.map((q, i) => ({ i, n: Math.max(1, Number(q.count) || 1), from: q.from || d.location || null, s: q.after_s, felled: q.after_felled, came: null, left: Math.max(1, Number(q.count) || 1), said: false })) };
    F.total = F.groups.reduce((n, q) => n + q.n, 0); F.many = F.total >= MANY; this.on.set(d.id, F);
    // who is there already belongs to the group of his place, else to the first that has room
    for (const x of bodies.filter((b) => !b.down && !b.dead)) { const q = F.groups.find((k) => k.left > 0 && k.from && k.from === x.at) || F.groups.find((k) => k.left > 0); if (!q) break; q.left--; this.take(F, q, x); }
    // with another way that is quiet it sleeps till somebody has seen him; with any other way till he comes near them
    const o = this.otherWay(d); F.asleep = !F.quiet && !!o && !!(F.men.length || d.location || isQuiet(o.def));
    if (F.quiet) this.hide(F); else for (const q of F.groups) if (!this.atOnce(q)) this.hold(F, q);
    this.log.push(`${d.id}: ${F.groups.map((q) => q.n).join('+')}${F.quiet ? ' quiet' : ''}${F.asleep ? ' asleep' : ''}, ${F.men.length} there`);
    if (F.quiet || P(d, 'lure')) this.lures.set(d.id, { d, F });
    this.note(F);
  }
  atOnce(q) { return !(Number(q.s) > 0) && !(Number(q.felled) > 0); }
  // one of the goal's men
  take(F, q, x, made = false) {
    const m = { x, id: x.id, q, made, best: null, stuck: 0, wet: 0, anew: 0, done: false }; F.men.push(m); x.oneMan = F.d.id; x.hostileFor = F.d.id; if (x.hp == null) x.hp = 100;
    if (F.many && !x.tac) x.extraFor = 'men:' + F.d.id; return m;
  }
  // a group the file has put there already waits at its place till its time is there; who is struck there does not wait
  hold(F, q) { for (const m of F.men) if (m.q === q) m.x.waits = { at: m.x.pos.clone(), along: new THREE.Vector3(1, 0, 0), first: false }; }

  // ---------------------------------------------------------------- one more man of a group: he comes out of a place the player does not see
  // who they are: like the first of them, else as the file spawns them anywhere, else by the group's name
  kind(F) {
    const m = F.men.find((k) => !k.made) || F.men[0]; if (F.kind || m) return (F.kind = F.kind || { npcId: m.x.npcId, model: m.x.model });
    const t = F.d.target || 'guard', bare = t.replace(/^obj_/, ''), D = this.s.ctx.def, a = (D.stages || []).flatMap((q) => q.on_enter || []).find((q) => q.do === 'spawn_npc' && (q.npc === t || q.id === t || q.id === bare || String(q.id).startsWith(bare + '_')));
    return (F.kind = a ? { npcId: a.npc ?? null, model: a.model } : t.startsWith('npc_') ? { npcId: t, model: undefined } : { npcId: null, model: bare.replace(/s$/, '') });
  }
  hidden(q) { const W = this.s.ways, hero = this.g.heroF0(); return !W.seen(q) || !W.clear(hero, q, 0.1, true); }
  // dry, on the ground, with a way to him that is no long detour
  good(q, to, most) {
    const W = this.s.ways, k = W.km(q); if (W.inWater(q) || W.walls.wet(k.x, k.y)) return false;
    const c = W.whole(k, W.km(to), false); if (!c) return false; let L = 0, a = k; for (const p of c) { L += Math.hypot(p.x - a.x, p.y - a.y) * 1000; a = p; } return L < most;
  }
  // the place a group comes out of: `from` itself when it is near and out of his sight, else that side, farther off, then the other sides
  gate(from, m) {
    const g = this.g, hero = g.heroF0(), km = from && this.s.ctx.resolveLocation(from), at = km && g.onGround(g.kmToF0(km)); let tries = 0;
    if (at) { const L = far(at, hero), q = g.onGround(g.free(at, 5, 0.9)); if (L > 16 && L < 95 && this.hidden(q) && this.good(q, hero, L * 1.6 + 20)) return q; }
    const w = at && far(at, hero) > 3 ? flat(at).sub(flat(hero)) : new THREE.Vector3(Math.sin(g.state.camYaw || 0), 0, Math.cos(g.state.camYaw || 0)), a0 = Math.atan2(w.x, w.z), open = [];
    for (const [L, turns] of [[m, [0, 0.45, -0.45]], [m * 1.6, [0, 0.45, -0.45]], [m, [0.95, -0.95, 1.6, -1.6, 2.3, -2.3, Math.PI]], [m * 0.6, [0, 0.95, -0.95, 1.9, -1.9, Math.PI]]]) for (const a of turns) {
      const q = g.onGround(g.free(g.onGround(flat(hero).add(new THREE.Vector3(Math.sin(a0 + a) * L, 0, Math.cos(a0 + a) * L))), 7, 0.9)), D = far(q, hero); if (D < L * 0.6 || D < 16) continue;
      if (!this.hidden(q)) { if (D > 40) open.push([q, D, L]); continue; } if (++tries > 12) break; if (this.good(q, hero, L * 1.7 + 15)) return q;
    }
    for (const [q, , L] of open.sort((x, y) => y[1] - x[1]).slice(0, 4)) if (this.good(q, hero, L * 1.7 + 15)) return q;          // (an open plain, and he looks everywhere at once: as far off as it goes)
    return null;
  }
  // beside the first of his group, never in another
  beside(at, i, hero) {
    const g = this.g, w = flat(hero).sub(flat(at)).normalize(), free = (q) => ![...g.npcs.values()].some((n) => !n.gone && far(n.pos, q) < 1.1);
    for (let k = i; k < i + 12; k++) { const b = Math.ceil(k / 2) * (k % 2 ? 1 : -1), q = g.onGround(g.free(flat(at).add(new THREE.Vector3(w.z, 0, -w.x).multiplyScalar((b % 4) * 2.2)).addScaledVector(w, -Math.floor(k / 5) * 2.2), 3, 0.8)); if (free(q) && !this.s.ways.inWater(q) && (far(q, at) < 1.5 || this.s.ways.clear(at, q, 0.3)) && (this.hidden(q) || !this.hidden(at))) return q; }
    return null;
  }
  // (somebody with a name is one person: the next of his group has his look, not his name)
  body(F, q) { const K = this.kind(F), id = this.g.spawnNpc({ npcId: oneMan(K.npcId) ? null : K.npcId, model: K.model, localId: F.d.target, entityId: `${F.d.id}_g${q.i + 1}_${++this.made}` }); return this.g.npcs.get(id) || null; }
  make(F, q) {
    const g = this.g, hero = g.heroF0(), K = this.kind(F), how = comes({ ...K, localId: F.d.target }), m = Math.max(30, how.m * 0.65);
    // (no such place for so long: they come from the very place the mission names, seen or not.  In the dice hall he stood alone in the dark for 75 s)
    if (q.lackT == null) q.lackT = this.time; const km = this.time - q.lackT > LACK_S && q.from && this.s.ctx.resolveLocation(q.from), own = km && g.onGround(g.kmToF0(km));
    if (own && far(own, hero) > 7 && !this.s.ways.inWater(own)) { q.at = own; q.row = 0; return this.born(F, q, this.beside(own, q.n - q.left, hero) || g.onGround(g.free(own, 5, 0.9)), hero); }
    if (!q.at || q.n - q.left === 0 || far(q.at, hero) > 90 || !this.hidden(q.at)) { if (q.lookT != null && this.time - q.lookT < 1) return null; q.lookT = this.time; q.at = this.gate(q.from, m); q.row = 0; if (!q.at) { this.s.gap('places', 'group:' + F.d.id, `defeat ${F.d.id}: no place for group ${q.i + 1} to come from`); return null; } }
    const at = this.beside(q.at, q.row++, hero); if (!at) { if (q.row > 24) q.at = null; return null; }
    q.lackT = null; return this.born(F, q, at, hero);
  }
  born(F, q, at, hero) {
    const x = this.body(F, q); if (!x) return null;
    q.left--; x.group = `${F.d.target}_g${q.i + 1}`; x.hp = 100; x.task = 'fight_player'; x.madeFor = F.d.id; this.set(x, at, hero); const M = this.take(F, q, x, true); this.run(F, M); return M;
  }
  set(x, at, hero) { this.s.moveThing(x, at); x.home = at.clone(); x.way = null; x.path = null; x.yaw = Math.atan2(hero.x - at.x, hero.z - at.z); if (x.obj) x.obj.rotation.y = x.yaw; }
  // he runs in (foes_come.js walk) and fights from 20 m on
  run(F, m) { const x = m.x, how = comes(x); x.waits = null; if (x.task !== 'fight_player') x.task = 'fight_player'; const D = far(x.pos, this.g.heroF0()); m.best = null; m.stuck = 0; if (D > 20) x.comes = { id: F.d.id, d: {}, v: Math.max(4.4, how.v), big: false, t: 0 }; else { const T = this.tac; if (T) (x.tac || T.init(x)).alerted = true; } }

  // ---------------------------------------------------------------- a group's time is there
  come(F, q) {
    q.came = F.t; F.idle = 0; for (const m of F.men) if (m.q === q && !m.done) this.run(F, m); q.tell = q.i > 0;
    this.log.push(`${F.d.id}: group ${q.i + 1} (${q.n}) at ${Math.round(F.t)} s`);
  }
  // the words as they come: how many, and from which side of the picture
  tell(F, q) {
    q.tell = false; const L = F.men.filter((m) => m.q === q && !m.done); if (!L.length) return; const c = new THREE.Vector3(); for (const m of L) c.add(m.x.pos); c.divideScalar(L.length);
    const hero = this.g.heroF0(), yaw = this.g.state.camYaw || 0, side = sideOf(wrap(yaw - Math.atan2(c.x - hero.x, c.z - hero.z))), k = side === 'left' ? 'left_' : side; q.side = side;
    const h = this.g.hud, t = (l) => `${q.n > 1 ? word(l, 'come', q.n) : word(l, 'come1')} ${word(l, k)}`; this.log.push('say ' + t('en')); if (h && h.toast) h.toast(t(this.lang), 2.6);
  }
  up(F) { return F.men.filter((m) => !m.done && !m.x.down && !m.x.dead && !m.x.gone); }
  felled(F) { const o = this.goal(F.d.id); return o ? o.n || 0 : F.men.filter((m) => m.done).length; }
  groups(F, dt) {
    F.t += dt; const up = this.up(F), out = up.filter((m) => m.q.came !== null), next = F.groups.find((q) => q.came === null), room = atOnce() - out.length;
    if (next) {
      const last = F.groups[next.i - 1], since = last ? F.t - last.came : F.t, n = this.felled(F); const hurt = F.men.some((m) => m.q === next && m.x.hurt && !m.done);
      F.idle = out.length || F.groups.some((q) => q.came !== null && q.left > 0) ? 0 : F.idle + dt;
      // (no more of them at once than his phone and he can bear: the next group waits till the field is thinner)
      const due = hurt || (this.atOnce(next) ? true : Number(next.s) > 0 ? since >= Number(next.s) : n >= Number(next.felled)) || (!!last && F.idle > BREATH_S);
      if (due && (!last || hurt || out.length + Math.min(next.n, 3) <= atOnce())) this.come(F, next);
    }
    for (const q of F.groups) { if (q.came === null) continue; if (q.left > 0 && room > 0) this.make(F, q); if (q.tell && (!q.left || F.men.some((m) => m.q === q && !m.done))) this.tell(F, q); }
  }
  // ---------------------------------------------------------------- nobody is waited for for ever
  watch(F, dt) {
    const g = this.g, hero = g.heroF0();
    for (const m of F.men) {
      const x = m.x; if (m.done) { if (m.made && !m.put && (x.down || x.dead)) { m.put = true; this.lying.push(x); } continue; }
      // he is not there any more, or lies there, and nobody said so: he counts
      if (x.gone || g.npcs.get(m.id) !== x || x.down || x.dead) { m.lost = (m.lost || 0) + dt; if (m.lost > 0.6) this.count(m, true); continue; }
      if ((F.quiet && !F.alarm) || m.q.came === null || x.waits || x.loaded === false) continue;
      const D = far(x.pos, hero), wet = this.s.ways.inWater(x.pos); m.wet = wet ? m.wet + dt : 0;
      // (near, and a wall of the story's own place between them all the time: he pushed at the back wall of the dice hall from outside for two minutes)
      m.wall = D < NEAR_M && D > 3 && this.s.ways.trunk(x.pos, hero) ? (m.wall || 0) + dt : 0; if (m.wall > WALL_S) { m.wall = 0; this.anew(F, m, hero); continue; }
      if (D < NEAR_M && !wet) { m.stuck = 0; m.best = null; continue; }
      if (m.best === null || D < m.best - 1.5) { m.best = D; m.stuck = 0; } else m.stuck += dt; const archer = x.tac && x.tac.kind === 'archer' && D < 45 && this.s.ways.clear(x.pos, hero, 0.1, true);
      if (archer && !wet) { m.stuck = 0; continue; }
      if (m.wet > WET_S || m.stuck > STUCK_S || D > 170) this.anew(F, m, hero);
    }
  }
  anew(F, m, hero) {
    const x = m.x; m.stuck = m.wet = 0; m.best = null; if (this.g.leavers && this.g.leavers.seen && this.g.leavers.seen(x) && far(x.pos, hero) < 40 && !m.late) { m.late = true; m.stuck = STUCK_S - 5; return; }          // (before his eyes: a little later)
    m.late = false; const at = m.anew < 2 && this.gate(m.q.from, 40), q = at && this.beside(at, m.anew, hero); m.anew++;
    if (q) { this.log.push(`${m.id}: could not come, anew`); if (this.tac && x.tac) { this.tac.release(x); x.tac.state = 'idle'; x.tac.engaged = false; } this.set(x, q, hero); this.run(F, m); return; }
    this.log.push(`${m.id}: cannot come, he has run`); this.count(m, true); x.waits = x.comes = null; x.fled = true; x.task = 'flee'; if (this.hidden(x.pos)) this.g.despawnNpc(x.id);
  }
  count(m, fled) { this.g.bus.emit('NpcDown', { entityId: m.id, npcId: m.x.npcId ?? null, tag: m.x.localId ?? null, fled, killed: false }); m.done = true; }
  fell(e) { for (const F of this.on.values()) for (const m of F.men) if (m.id === e.entityId && !m.done) { m.done = true; m.fell = !e.fled; if (F.quiet && !F.alarm) this.log.push(`${m.id}: taken unseen`); } }

  // ---------------------------------------------------------------- they have not seen him yet
  hide(F) {
    const g = this.g, hero = g.heroF0(), d = F.d;
    for (const q of F.groups) if (this.atOnce(q) || !groupsOf(d)) { q.came = 0; while (q.left > 0) if (!this.post(F, q)) break; } else this.hold(F, q);
    F.men.forEach((m, i) => { if (m.q.came !== null) this.guard(F, m, i, hero); });
    this.eyes(F);
  }
  // a guard the file did not put there: at the goal's place, not on top of another
  post(F, q) {
    const g = this.g, hero = g.heroF0(), km = q.from && this.s.ctx.resolveLocation(q.from); const at = km ? g.onGround(g.kmToF0(km)) : g.onGround(flat(hero).add(new THREE.Vector3(Math.sin(g.state.camYaw || 0) * 24, 0, Math.cos(g.state.camYaw || 0) * 24)));
    const i = q.n - q.left, a = i * 2.1, p = g.onGround(g.free(at.clone().add(new THREE.Vector3(Math.sin(a) * (i ? 5 : 0), 0, Math.cos(a) * (i ? 5 : 0))), 5, 0.9)), x = this.body(F, q); if (!x) return null;
    q.left--; x.madeFor = F.d.id; this.set(x, p, hero); return this.take(F, q, x, true);
  }
  // he keeps his post, looks out from it away from where the player comes, and to both sides by turns
  guard(F, m, i, hero) {
    const x = m.x; if (!x.task || x.task === 'fight_player' || x.task === 'stand_guard') x.task = 'stand_guard'; x.unaware = F.d.id; if (x.tac) { if (this.tac) this.tac.release(x); x.tac.state = 'idle'; x.tac.engaged = x.tac.alerted = false; }
    if (x.round || x.scan || x.faces || (x.path && x.path.length) || x.task !== 'stand_guard') return;
    const base = Math.atan2(x.pos.x - hero.x, x.pos.z - hero.z) + [0, 0.7, -0.7, 0.35][i % 4]; x.yaw = base; if (x.obj) x.obj.rotation.y = base; x.scan = { base, k: 0, left: 3.5 + (i % 3) * 1.5, every: 5 }; m.scan = x.scan; m.post = x.pos.clone();
  }
  // the page's own eyes: the sign over a guard's head that fills, his view on the small map (game.js updateStealth)
  eyes(F) { const L = this.up(F).filter((m) => m.x.unaware === F.d.id).map((m) => m.id); if (L.length) this.g.bus.emit('StealthStarted', { objectiveId: 'quiet:' + F.d.id, watchers: L, detectS: Number(P(F.d, 'detect_meter_s')) || SEES_S, sight: Number(P(F.d, 'sight_m')) || SIGHT_M, place: null, target: F.d.target, follow: false }); }
  quiet(F, dt) {
    const c = this.s.ctx, f = P(F.d, 'alarm_flag'); F.t += dt; if (F.alarm) return;
    if (f && c.getFlag(f)) return this.cry(F, 'told');
    for (const m of F.men) { const x = m.x; if (m.done || x.down || x.dead || x.unaware !== F.d.id) continue; if (x.meter >= 1) return this.cry(F, 'seen', m); if (x.hurt && !x.heldDown) { m.cry = (m.cry || 0) + dt; if (m.cry > CRY_S) return this.cry(F, 'struck', m); } }
    // all who were there lie down unseen, and more are to come: they come and find them
    if (groupsOf(F.d) && F.groups.some((q) => q.came === null || q.left > 0)) { if (!this.up(F).some((m) => m.q.came !== null)) { F.idle += dt; if (F.idle > BREATH_S) this.wake(F); } }
  }
  // one of them cries out.  Is the other way a fight, that one goes on and this one is closed; is it something else (wake a friend), he may do it still, or fell them here, loud
  cry(F, why, m) {
    const c = this.s.ctx, f = P(F.d, 'alarm_flag'), o = this.otherWay(F.d), fight = !!o && o.def.type === 'defeat', loud = fight ? this.on.get(o.def.id) || null : null; F.why = why; this.log.push(`${F.d.id}: alarm, ${why}${m ? ' ' + m.id : ''}`);
    if (f && !c.getFlag(f)) c.setFlag(f, true); this.wake(F); const T = this.tac; if (T && m && m.x.tac && T.say && !m.x.down) T.say(m.x, 't_help', 2);
    const g = this.goal(F.d.id); if (fight && g && g.state === 'active') { g.state = 'left'; for (const k of this.up(F)) if (loud && !loud.men.some((n) => n.x === k.x) && o.def.target === F.d.target) { const q = loud.groups.find((n) => n.left > 0); if (q) { q.left--; this.take(loud, q, k.x, k.made); k.given = true; } } if (loud) this.rouse(loud); }
    this.say('seen', 0, 0, 3); this.note(F);
  }
  wake(F) {
    F.alarm = true; F.t = 0; F.idle = 0; this.g.bus.emit('StealthEnded', { objectiveId: 'quiet:' + F.d.id }); this.lures.delete(F.d.id); const T = this.tac;
    for (const m of F.men) { const x = m.x; if (x.unaware !== F.d.id) continue; this.open(x); if (m.done || x.down || x.dead || x.gone) continue; x.task = 'fight_player'; x.lure = null; if (T) (x.tac || T.init(x)).alerted = true; m.best = null; m.stuck = 0; }
    for (const q of F.groups) if (q.came !== null) q.came = 0;
  }
  open(x) { x.unaware = null; x.scan = null; x.meter = 0; x.faceTarget = null; this.home(x); }
  rouse(F) { if (!F.asleep) return; F.asleep = false; F.t = 0; this.log.push(`${F.d.id}: awake`); }
  // a fight that is only one of two ways waits till he has begun it: near them, or a blow has fallen
  sleeps(F) {
    const hero = this.g.heroF0(), o = this.otherWay(F.d); if (!o || F.men.some((m) => m.done || m.x.hurt || (m.x.tac && m.x.tac.engaged))) return this.rouse(F); if (isQuiet(o.def)) return;
    const km = F.d.location && this.s.ctx.resolveLocation(F.d.location), at = km && this.g.kmToF0(km), near = (p, r) => p && far(p, hero) < r; if (near(at, Math.max(12, F.d.radius_m || 0)) || F.men.some((m) => near(m.x.pos, 14))) this.rouse(F);
  }

  // ---------------------------------------------------------------- a stone draws him off
  listen() {
    const h = this.g.c && this.g.c.heroControls, N = h && h.carry && h.carry.noises; if (!N) return; for (const n of N) { if (this.heard.has(n)) continue; this.heard.add(n); this.noise(this.g.root ? n.p.clone().sub(this.g.root.position) : n.p); }
  }
  guards() { const out = new Set(); for (const { d, F } of this.lures.values()) { if (F) { for (const m of this.up(F)) if (m.x.unaware === d.id) out.add(m.x); continue; } for (const w of this.g.stealthWatchers ? this.g.stealthWatchers().keys() : []) out.add(w); } return [...out].filter((w) => !w.gone && !w.down && !w.dead && !w.heldDown && w.task !== 'fight_player'); }
  // the nearest who hears it goes, one at a time from one stone; the others only look there (satchel.js noise)
  noise(p) {
    const L = this.guards().filter((w) => far(w.pos, p) < HEARS_M && !(w.meter >= 1) && (!w.ai || w.lure)).sort((a, b) => far(a.pos, p) - far(b.pos, p)), w = L[0]; if (!w) return null;
    const to = this.g.onGround(this.g.free(this.g.onGround(flat(p)), 4, 0.6)); if (this.s.ways.inWater(to)) return null;
    if (w.lure) { w.lure.to = to; w.lure.t = 0; w.lure.mode = 'go'; } else { w.lure = { to, t: 0, mode: 'turn', post: w.pos.clone(), yaw: w.yaw, scan: w.scan || null, ai: w.ai || null }; w.scan = null; w.ai = (n, hero, dt) => this.look(n, dt); }
    w.lookAtNoise = 0; w.faceTarget = to.clone(); this.drawn = (this.drawn || 0) + 1; this.log.push(`${w.id}: hears a stone at ${far(w.pos, p).toFixed(0)} m`); this.say('drawn', 0, 0, 2); return w;
  }
  look(n, dt) {
    const L = n.lure; if (!L) { n.ai = null; return false; } L.t += dt; n.speed = 0;
    if (L.mode === 'turn') { n.faceTarget = L.to.clone(); if (L.t > 0.7) { L.mode = 'go'; L.t = 0; n.faceTarget = null; } return true; }
    if (L.mode === 'go') { n.faceTarget = null; if (far(n.pos, L.to) > 1.3 && L.t < 16) { this.s.step(n, L.to, dt, 1.7, 0.9); return true; } L.mode = 'look'; L.t = 0; L.yaw0 = n.yaw; return true; }
    if (L.mode === 'look') { const a = L.yaw0 + Math.sin(L.t * 1.6) * 0.7; n.faceTarget = n.pos.clone().add(new THREE.Vector3(Math.sin(a) * 4, 0, Math.cos(a) * 4)); if (L.t > LOOKS_S) { L.mode = 'back'; L.t = 0; n.faceTarget = null; } return true; }
    if (far(n.pos, L.post) > 0.6 && L.t < 25) { this.s.step(n, L.post, dt, 1.4, 0.3); return true; }
    if (far(n.pos, L.post) > 0.6 && this.hidden(n.pos) && this.hidden(L.post)) this.s.moveThing(n, L.post.clone()); this.home(n); return true;
  }
  // he is on his post again (or all is over): the one he was before the stone
  home(n) { const L = n.lure; if (!L) return; n.lure = null; n.ai = L.ai; n.faceTarget = null; if (n.unaware || !n.task || n.task === 'stand_guard') { n.scan = L.scan; n.yaw = L.scan ? n.yaw : L.yaw; } }
  // stones to throw lie at his feet when the goal begins, for he may have none
  lureGoal(d) {
    if (d.type !== 'reach_unseen' || P(d, 'lure') !== true) return; this.lures.set(d.id, { d, F: null });
  }
  stones(L) {
    const h = this.g.c && this.g.c.heroControls, C = h && h.carry; if (!C || !C.add || L.stones) return; L.stones = true; if (C.held && C.held.kind === 'stone') return; const s = h.state;
    if (C.things && C.things.filter((t) => t.kind === 'stone' && far(t.pos, s.pos) < 6).length < 2) for (const [a, r] of [[1.6, 0.7], [2.1, -0.5], [2.6, 0.4]]) { const y = s.yaw || 0; C.add('stone', h.freeSpot(s.pos.clone().add(new THREE.Vector3(Math.sin(y) * a - Math.cos(y) * r, 0, Math.cos(y) * a + Math.sin(y) * r)), 3, 0.3)); }
    this.say('stone', 0, 0, 4);
  }

  // ---------------------------------------------------------------- what he reads beside the goal
  note(F) {
    const o = this.goal(F.d.id); if (!o) return; const need = (F.d.count > 0 ? F.d.count : F.total), left = Math.max(0, need - (o.n || 0)), later = F.groups.reduce((n, q) => n + (q.came === null ? q.n : q.left), 0), here = Math.max(0, left - later); let t;
    if (F.quiet && !F.alarm) t = (l) => `${word(l, 'unseen')} · ${word(l, 'left', left)}`; else if (F.asleep) t = null; else if (later > 0 && left > 0) t = (l) => word(l, 'more', here, Math.min(left, later)); else t = (l) => `${F.quiet && F.why ? word(l, 'found') + ' · ' : ''}${word(l, 'left', left)}`;
    const key = t ? t('en') : ''; if (F.noted === key) return; F.noted = key; o.note = t ? { en: t('en'), hi: t('hi') } : undefined;
  }

  // ---------------------------------------------------------------- every step
  update(dt) {
    const g = this.g, r = g.runner; this.tidy(dt); if (!this.on.size && !this.lures.size) return; if (!this.s.ctx || !r || r.state !== 'stage') return; this.time += dt; const still = g.cine || this.s.dark || (this.s.cutsNow && this.s.cutsNow.length);
    for (const F of [...this.on.values()]) { const o = this.goal(F.d.id); if (!o || o.state !== 'active') { if (o && (o.state === 'done' || o.state === 'left')) continue; if (!o) this.end(F.d.id); continue; }
      if (still) continue; if (F.asleep) this.sleeps(F); if (F.quiet && !F.alarm) this.quiet(F, dt); else if (!F.asleep) this.groups(F, dt); if (this.on.has(F.d.id) && o.state === 'active') { this.watch(F, dt); this.note(F); } }
    if (this.lures.size && !still) { for (const L of this.lures.values()) { const o = this.goal(L.d.id); if (o && o.state === 'active' && (P(L.d, 'lure') === true)) this.stones(L); } this.listen(); }
  }
  // the fallen he made are taken away when nobody looks; six may lie there
  tidy(dt) { this.tidyT = (this.tidyT || 0) - dt; if (this.tidyT > 0 || !this.lying.length) return; this.tidyT = 1; this.lying = this.lying.filter((x) => !x.gone); const hero = this.g.heroF0(); for (const x of [...this.lying]) if ((this.lying.length > 6 || !this.on.size) && this.hidden(x.pos) && far(x.pos, hero) > 6) { this.g.despawnNpc(x.id); this.lying.splice(this.lying.indexOf(x), 1); } }
  // the goal is over: who still stands runs, the file's own people stay as they are
  end(id) {
    this.lures.delete(id); for (const n of this.g.npcs.values()) if (n.lure && !this.lures.size) this.home(n); const F = this.on.get(id); if (!F) return; this.on.delete(id); if (F.quiet && !F.alarm) this.g.bus.emit('StealthEnded', { objectiveId: 'quiet:' + id });
    for (const m of F.men) { const x = m.x; if (x.gone) continue; if (x.unaware === id) this.open(x); if (m.given) continue; x.oneMan = null; x.waits = null; x.comes = null; if (!m.made) continue; if (x.down || x.dead || m.fell) {          // (the last one: he is falling as the goal ends)
        if (!this.lying.includes(x)) this.lying.push(x); continue; } if (this.hidden(x.pos)) { this.g.despawnNpc(x.id); continue; } if (x.tac && this.tac) this.tac.release(x); x.fled = true; x.flight = { near: true, unseen: 0, ran: 0 }; x.task = 'flee'; }
  }
  testApi() { return { fights: [...this.on.values()].map((F) => ({ id: F.d.id, t: Math.round(F.t * 10) / 10, quiet: F.quiet, alarm: !!F.alarm, why: F.why || null, asleep: !!F.asleep, total: F.total, up: this.up(F).length, groups: F.groups.map((q) => ({ n: q.n, came: q.came, left: q.left, side: q.side || null })), men: F.men.map((m) => ({ id: m.id, g: m.q.i + 1, done: m.done, anew: m.anew })) })), drawn: this.drawn || 0, log: this.log.slice(-60) }; }
}
