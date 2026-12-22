// One room of the Sabha: up to 8 players in the same world, and the server's word on where each is, who struck whom,
// who won a bout, a race or the archery, and what the contracts pay.  The page moves its own hero at once (prediction);
// the room takes a move only when it could be true (speed), a blow only when it could land and the epic's rules of
// fair fight allow it (dharma-yuddha), an arrow by its own flight, money only from its own purse.  Nothing here reads
// the clock or the network: `now()` and `send()` come in, so the tests drive it step by step.
import * as R from './rules.js';
import { travelSpots } from './venues.js';

const { WEAPONS, HIT, SPEED, MOVE, DAY, DUELS, DUEL, RACE, ARCHERY, CONTRACTS, BANDIT, DOWN, HOLD, GUARD, ASK, PAYGAP, CAME } = R;
const r2 = (x) => Math.round(x * 100) / 100;
const r3 = (x) => Math.round(x * 1000) / 1000;
const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
// what a page sends as an id or a kind: a short text or nothing; and a row of a table of ours, never of the language's
const str = (x) => (typeof x === 'string' ? x.slice(0, 40) : '');
const row = (table, k) => (typeof k === 'string' && Object.hasOwn(table, k) ? table[k] : null);
const ARMS = ['fists', 'sword', 'mace', 'spear', 'bow'];
// the strike a page shows (its hero's move, preview/src/game/player/body.js MOVES), passed on for the others to see
const SHOWN = ['', 'cut', 'chop', 'thrust', 'sweep', 'smash', 'jabR', 'jabL', 'hook', 'kick', 'roll', 'bow', 'namaste'];

export class Room {
  constructor({ code, venues, now = () => Date.now(), rand = Math.random, dev = false, send = () => {}, kick = () => {} }) {
    this.code = code; this.V = venues; this.now = now; this.rand = rand; this.dev = dev; this.send = send; this.kick = kick;
    this.owner = null;            // the room's maker (then the longest there): may send a player away (doc 21 Q4)
    this.players = new Map(); this.duels = new Map(); this.race = null; this.archery = null; this.contract = null;
    this.hour = DAY.start; this.clockT = now(); this.seq = 0; this.emptyT = 0; this.log = [];
    this.spots = travelSpots(venues);
  }
  get size() { return this.players.size; }
  note(x) { this.log.push(x); if (this.log.length > 300) this.log.splice(0, 100); }
  id(prefix) { return prefix + (++this.seq).toString(36); }
  out(to, msg) { if (to === '*') { for (const p of this.players.values()) this.send(p.id, msg); } else this.send(to, msg); }
  ev(to, e, x = {}) { this.out(to, { t: 'ev', e, ...x }); }
  no(pid, ref, why, x = {}) { this.note(`no ${ref} ${why}`); this.send(pid, { t: 'no', ref, why, ...x }); return false; }
  day() { return R.isDay(this.hour); }
  inSabha(p) { return R.dist2(p.p, this.V.sabha.at) <= this.V.sabha.r; }
  busy(p) { return !!(p.duel || (this.race && this.race.ents.has(p.id)) || (this.archery && this.archery.ents.has(p.id)) || (this.contract && this.contract.team.has(p.id))); }

  // ---------------------------------------------------------------- players
  add({ id, name, kingdom, token = null }) {
    // the first of the eight places round the Sabha's floor where nobody stands
    const s = this.V.sabha.at, spot = (i) => { const a = (i / R.LIMITS.players) * Math.PI * 2; return [r2(s[0] + Math.cos(a) * 4), r2(s[1] + Math.sin(a) * 4), 0]; };
    let n = 0; while (n < R.LIMITS.players - 1 && [...this.players.values()].some((q) => R.dist2(q.p, spot(n)) < 1.5)) n++;
    const p = {
      id, name, kingdom, p: spot(n), yaw: 0, mv: 'foot', w: 'fists', drawn: false, blk: false, low: false,
      seq: 0, moveT: this.now(), budget: 0, hp: HIT.hp, st: 'ok', duel: null, ask: null, lastHit: 0, sayT: 0, fixT: 0, travelT: 0,
      at: '', purse: 0, paidT: {}, up: 0, sheathT: 0, unfit: 0, tokenOld: null, jaya: 0, kirti: 0, adharma: 0, cheat: { speed: 0, hit: 0, money: 0, origin: 0, wall: 0 }, placed: false, raise: null, upAt: 0,
      token, away: false, awayT: 0, breath: 100, guardBroken: false, lowerT: 0, asked: new Map(), dnd: false, wl: [],
    };
    this.players.set(id, p);
    if (!this.owner) this.owner = id;
    this.ev('*', 'joined', { id, name, kingdom });
    this.welcome(p, false);
    return p;
  }
  welcome(p, resume) {
    const C = this.contract;
    this.send(p.id, { t: 'welcome', proto: R.PROTO, id: p.id, code: this.code, now: this.now(), hour: r2(this.hour), dev: this.dev, token: p.token, owner: this.owner, resume,
      you: { p: p.p, name: p.name, kingdom: p.kingdom, purse: p.purse, jaya: p.jaya, kirti: p.kirti, hp: p.hp, st: p.st, dnd: p.dnd,
        work: C && C.team.has(p.id) ? { kind: C.kind, at: C.kind === 'escort' ? this.V.escort.route : C.kind === 'raid' ? this.V.raid.at : this.V.defend.at } : null },
      players: [...this.players.values()].filter((q) => !q.away || q === p).map((q) => ({ id: q.id, name: q.name, kingdom: q.kingdom, jaya: q.jaya })), venues: this.V });
  }
  // the line dropped (doc 21 Q6): he is kept, out of sight, for HOLD.s; a bout stops with no winner, a race or the
  // archery goes on without him (doc 21 Q7); his purse, wins and place in the work wait for him
  drop(id) {
    const p = this.players.get(id); if (!p || p.away) return;
    p.away = true; p.awayT = this.now(); p.blk = false;
    if (p.duel) { const d = this.duels.get(p.duel); if (d) { const f = this.players.get(d.a === id ? d.b : d.a); this.endDuel(d, f && f.hp >= p.hp + DUEL.ahead ? f.id : null, 'dropped'); } }      // no line cut to save a lost bout
    for (const d of [...this.duels.values()]) if (!d.on && (d.a === id || d.b === id)) this.duels.delete(d.id);
    this.leaveContests(id);
    this.ev('*', 'away', { id, name: p.name });
  }
  rejoin(id, token = null) {
    const p = this.players.get(id); if (!p) return null;
    // a new secret with every return; the one before is good until he speaks (the welcome may be lost with the line)
    if (token) { p.tokenOld = p.token; p.token = token; }
    p.away = false; p.placed = false; p.budget = 0; p.moveT = this.now(); p.seq = 0;
    this.welcome(p, true);
    this.ev('*', 'back', { id, name: p.name, kingdom: p.kingdom });
    return p;
  }
  byToken(token) { if (typeof token !== 'string' || token.length < 16) return null; for (const p of this.players.values()) if (p.token === token || p.tokenOld === token) return p; return null; }
  // a race or the archery without him: over at once when everyone left in it is done (doc 21 Q7)
  leaveContests(id) {
    const C = this.race;
    if (C && C.ents.has(id)) {
      C.ents.delete(id);
      if (!C.ents.size) this.race = null;
      else if (C.phase === 'run' && [...C.ents.values()].every((x) => x.done)) this.endRace('done');
      else if (C.phase === 'lobby' && [...C.ents.values()].every((e) => e.ready)) this.begin(C);
    }
    const A = this.archery;
    if (A && A.ents.has(id)) {
      A.ents.delete(id);
      if (!A.ents.size) this.archery = null;
      else if (A.phase === 'run' && [...A.ents.values()].every((x) => x.left <= 0)) this.endArchery('done');
      else if (A.phase === 'lobby' && [...A.ents.values()].every((e) => e.ready)) this.begin(A);
    }
  }
  remove(id) {
    const p = this.players.get(id); if (!p) return;
    if (p.duel) { const d = this.duels.get(p.duel); if (d) this.endDuel(d, d.a === id ? d.b : d.a, 'left'); }
    for (const d of [...this.duels.values()]) if (!d.on && (d.a === id || d.b === id)) this.duels.delete(d.id);
    this.leaveContests(id);
    if (this.contract) { this.contract.team.delete(id); if (!this.contract.team.size) this.endContract(false, 'empty'); }
    this.players.delete(id);
    if (this.owner === id) { this.owner = this.players.size ? this.players.keys().next().value : null; if (this.owner) this.ev('*', 'owner', { id: this.owner }); }
    this.ev('*', 'left', { id, name: p.name });
  }

  // ---------------------------------------------------------------- a message from a page
  handle(pid, m) {
    const p = this.players.get(pid); if (!p || p.away || !m || typeof m.t !== 'string') return false;
    p.tokenOld = null;
    switch (m.t) {
      case 'st': return this.state(p, m);
      case 'hit': return this.strike(p, m);
      case 'shoot': return this.shoot(p, m);
      case 'duel': return this.challenge(p, m);
      case 'answer': return this.answer(p, m);
      case 'yield': return this.yieldBout(p);
      case 'race': return this.joinRace(p);
      case 'archery': return this.joinArchery(p);
      case 'go': return this.ready(p);
      case 'quit': return this.quitContest(p);
      case 'contract': return this.startContract(p, m);
      case 'join_contract': return this.joinContract(p);
      case 'bind': return this.bind(p, m);
      case 'raise': return this.raise(p, m);
      case 'say': return this.say(p, m);
      case 'give': return this.give(p, m);
      case 'travel': return this.travel(p, m);
      case 'dev': return this.devSet(p, m);
      case 'dnd': p.dnd = !!m.on; this.ev(p.id, 'dnd', { on: p.dnd }); return true;
      case 'send_away': return this.sendAway(p, m);
      default:
        if (/earn|money|pay|purse|gold|score|win|hp|heal/i.test(m.t)) p.cheat.money++;
        return this.no(pid, m.t.slice(0, 16), 'unknown');
    }
  }

  // ---------------------------------------------------------------- moving: the page's own hero, checked for speed
  state(p, m) {
    const now = this.now();
    if (!R.inMap(m.p) || !R.finite(m.yaw) || !R.MOUNTS.includes(m.mv) || !ARMS.includes(m.w)) return this.no(p.id, 'st', 'bad');
    const mv = m.mv; p.yaw = r3(R.yawOf(m.yaw)); p.mv = mv; p.w = m.w; if (p.drawn && !m.dr) p.sheathT = now; p.drawn = !!m.dr; p.low = !!m.lo;
    p.blk = !!m.bk && this.now() >= p.lowerT;          // a blow just struck lowered the guard (doc 21 Q2)
    p.wl = Array.isArray(m.wl) ? m.wl.filter((x) => typeof x === 'string').slice(0, R.LIMITS.players) : []; p.at = SHOWN.includes(m.at) ? m.at : '';
    if (Number.isSafeInteger(m.seq) && m.seq > p.seq) p.seq = m.seq;
    const racing = this.race && this.race.phase === 'run' && this.race.ents.has(p.id) && !this.race.ents.get(p.id).done;
    const rate = racing ? SPEED[mv] * RACE.k + RACE.plus : SPEED[mv] * MOVE.k + MOVE.plus, cap = rate * (racing || p.duel ? MOVE.holdS : MOVE.holdFarS);        // a phone's updates come late and all at once; tight where it counts
    const prevT = p.moveT; const dt = Math.min(5, Math.max(0, (now - prevT) / 1000)); p.moveT = now;
    p.budget = Math.min(cap, p.budget + rate * dt); p.up = Math.min(MOVE.upHold, p.up + MOVE.up * dt);
    if (!p.placed) {
      // the first update after the welcome or a travel: the page has put him on the ground near the spot (a free place
      // a few metres off, at the ground's height, which the server does not know)
      if (R.dist2(m.p, p.p) > 25) return this.fix(p, 'start');
      p.placed = true; p.p = [r2(m.p[0]), r2(m.p[1]), r2(m.p[2])]; p.budget = rate; p.up = 2;          // (a second's worth: his next ones may come all at once)
      return true;
    }
    const d = R.dist2(p.p, m.p);
    // the fallen lie where they fell
    if (p.st === 'down') return d <= DOWN.crawlM && Math.abs(m.p[2] - p.p[2]) < 1 ? true : this.fix(p, 'down');
    const rise = m.p[2] - p.p[2];
    if (d > p.budget + 0.05 || rise > p.up + 1 || rise < -MOVE.down) { p.cheat.speed++; if (racing) this.raceFoul(p); return this.fix(p, 'speed'); }
    p.budget -= d; if (rise > 0) p.up = Math.max(0, p.up - rise);
    const prev = p.p; p.p = [r2(m.p[0]), r2(m.p[1]), r2(m.p[2])];
    if (this.race) this.raceMove(p, prev, p.p, prevT, now);
    return true;
  }
  fix(p, why) {
    const now = this.now(); this.note(`fix ${p.id} ${why}`);
    if (now - p.fixT >= 150) { p.fixT = now; this.send(p.id, { t: 'fix', p: p.p, seq: p.seq, why }); }
    return false;
  }
  travel(p, m) {
    const to = row(this.spots, m.to); if (!to) return this.no(p.id, 'travel', 'where');
    if (p.st !== 'ok') return this.no(p.id, 'travel', 'down');
    // in a contract he may go straight to where it is (the start of the escort, the banyan, the festival ground)
    const own = this.contract && this.contract.team.has(p.id) && m.to === this.contract.kind && !p.duel;
    if (this.busy(p) && !own) return this.no(p.id, 'travel', 'busy');
    const now = this.now(); if (now - p.travelT < MOVE.travelGapS * 1000) return this.no(p.id, 'travel', 'soon');
    p.travelT = now; p.placed = false; p.budget = 0;
    const a = this.rand() * Math.PI * 2;
    p.p = [r2(to[0] + Math.cos(a) * 3), r2(to[1] + Math.sin(a) * 3), p.p[2]];
    this.send(p.id, { t: 'fix', p: p.p, seq: p.seq, why: 'travel', to: m.to });
    return true;
  }

  // ---------------------------------------------------------------- a blow: can it land, and may it (dharma-yuddha)
  strike(p, m) {
    const now = this.now();
    const kind = m.kind === 'heavy' ? 'heavy' : m.kind === 'kick' ? 'kick' : 'light';
    const tid = str(m.target);
    const t = this.players.get(tid) || (this.contract && this.contract.bandits.get(tid));
    if (!t || t === p) return this.no(p.id, 'hit', 'who');
    if (p.st !== 'ok' || p.hp <= 0) return this.no(p.id, 'hit', 'down');
    const W = kind === 'kick' ? WEAPONS.kick : WEAPONS[p.w];
    if (!W) return this.no(p.id, 'hit', 'arms');
    if (kind !== 'kick' && p.w !== 'fists' && !p.drawn) return this.no(p.id, 'hit', 'sheathed');
    const gap = W.speed * HIT.gapK * (kind === 'heavy' ? 1.6 : 1) * 1000;
    if (now - p.lastHit < gap) { p.cheat.hit++; return this.no(p.id, 'hit', 'fast'); }
    const d = R.dist2(p.p, t.p);
    if (d > W.reach + HIT.slack || Math.abs((t.p[2] || 0) - (p.p[2] || 0)) > 3) { p.cheat.hit++; return this.no(p.id, 'hit', 'far', { d: r2(d) }); }
    if (d > 0.3) {
      const f = R.fwdOf(p.yaw), u = unit(t.p[0] - p.p[0], t.p[1] - p.p[1]);
      if (f[0] * u[0] + f[1] * u[1] < HIT.face) { p.cheat.hit++; return this.no(p.id, 'hit', 'facing'); }
    }
    // a wall between them, as both pages see it: no blow (doc 21 Q8; the server has no walls of its own)
    if (!t.bandit && t.wl.includes(p.id)) {
      if (m.wall) return this.no(p.id, 'hit', 'wall');
      p.cheat.wall++;               // his own page saw no wall where the other's did: counted for the room's maker
    }
    p.lastHit = now;
    // striking lowers his guard (no blow from behind a raised guard)
    p.blk = false; p.lowerT = now + GUARD.lowerS * 1000;
    if (t.bandit) return this.strikeBandit(p, t, W, kind);
    // a player: only in a bout between these two, by its rules
    const D = p.duel && this.duels.get(p.duel);
    if (!D || !D.on || (D.a !== t.id && D.b !== t.id)) return this.no(p.id, 'hit', t.duel ? 'adharma_one' : 'no_bout');
    if (!this.day()) return this.no(p.id, 'hit', 'night');
    const R1 = DUELS[D.kind];
    if (!R1.bare && !t.drawn && now - t.sheathT < DUEL.sheathS * 1000) return this.no(p.id, 'hit', 'adharma_unarmed');      // it was already on its way
    if (t.mv !== 'foot') return this.no(p.id, 'hit', 'mounted');          // his fault, not the striker's
    const adharma = (why) => {
      p.adharma++; this.ev(p.id, 'adharma', { by: p.id, why }); this.ev(t.id, 'adharma', { by: p.id, why });
      if (p.adharma >= DUEL.adharmaToLose) this.endDuel(D, t.id, 'adharma');
      return this.no(p.id, 'hit', why);
    };
    if (t.st === 'down' || t.hp <= 0) return adharma('adharma_fallen');
    if (t.st === 'yielded') return adharma('adharma_yielded');
    if (!R1.bare && !t.drawn) return adharma('adharma_unarmed');
    if (p.mv !== 'foot') return adharma('adharma_mount');
    if (!(kind === 'kick' ? R1.bare : R1.arms.includes(p.w))) return this.no(p.id, 'hit', 'arms');
    if (R1.noLow && p.low) {
      p.adharma++;
      this.ev('*', 'foul', { by: p.id, to: t.id, why: 'below_navel' });
      this.endDuel(D, t.id, 'foul');
      return this.no(p.id, 'hit', 'foul');
    }
    let dmg = W.dmg[kind === 'heavy' ? 1 : 0], blk = false;
    if (t.blk && !t.guardBroken) { const f = R.fwdOf(t.yaw), u = unit(p.p[0] - t.p[0], p.p[1] - t.p[1]); if (f[0] * u[0] + f[1] * u[1] > 0.5) { dmg *= HIT.blockCut; blk = true; } }
    t.hp = Math.max(0, r2(t.hp - dmg));
    this.ev('*', 'hit', { by: p.id, to: t.id, dmg: r2(dmg), hp: t.hp, blk, kind });
    if (t.hp <= 0) { t.st = 'down'; this.endDuel(D, p.id, 'fall'); }
    return true;
  }
  strikeBandit(p, b, W, kind) {
    const C = this.contract;
    if (!C || !C.team.has(p.id)) return this.no(p.id, 'hit', 'not_team');
    if (b.st === 'yielded') { p.adharma++; C.adharma.set(p.id, (C.adharma.get(p.id) || 0) + 1); this.ev(p.id, 'adharma', { by: p.id, why: 'adharma_yielded' }); return this.no(p.id, 'hit', 'adharma_yielded'); }
    if (b.st !== 'fight') return this.no(p.id, 'hit', 'gone');
    const dmg = W.dmg[kind === 'heavy' ? 1 : 0];
    b.hp = Math.max(0, r2(b.hp - dmg)); b.stun = 0.6;
    if (b.hp <= 0) b.st = 'down';
    else if (b.hp <= BANDIT.yieldAt) b.st = 'yielded';          // he throws down his weapon and kneels: spare him, bind him
    this.ev('*', 'hit', { by: p.id, to: b.id, dmg: r2(dmg), hp: b.hp, kind, st: b.st });
    return true;
  }

  // ---------------------------------------------------------------- bouts (duels): a challenge, an answer, one on one
  challenge(p, m) {
    const kind = str(m.kind), t = this.players.get(str(m.to));
    if (!row(DUELS, kind)) return this.no(p.id, 'duel', 'kind');
    if (!t || t === p) return this.no(p.id, 'duel', 'who');
    if (!this.day()) return this.no(p.id, 'duel', 'night');
    if (this.busy(p) || this.busy(t)) return this.no(p.id, 'duel', 'busy');
    if (this.inSabha(p) || this.inSabha(t)) return this.no(p.id, 'duel', 'sabha');
    if (R.dist2(p.p, t.p) > DUEL.near) return this.no(p.id, 'duel', 'far');
    if (p.st !== 'ok' || t.st !== 'ok') return this.no(p.id, 'duel', 'down');
    if (t.away) return this.no(p.id, 'duel', 'who');
    if (p.mv !== 'foot') return this.no(p.id, 'duel', 'dismount');
    if (t.mv !== 'foot') return this.no(p.id, 'duel', 'mounted');
    if (t.dnd) return this.no(p.id, 'duel', 'dnd');
    const last = p.asked.get(t.id) || 0;
    if (this.now() - last < ASK.againS * 1000) return this.no(p.id, 'duel', 'soon');
    p.asked.set(t.id, this.now());
    for (const d of [...this.duels.values()]) if (!d.on && d.a === p.id) this.duels.delete(d.id);      // one challenge at a time
    const D = { id: this.id('d'), a: p.id, b: t.id, kind, on: false, askT: this.now(), far: 0, at: null, bout: false };
    this.duels.set(D.id, D);
    this.ev(t.id, 'duel_ask', { id: D.id, from: p.id, kind });
    this.ev(p.id, 'duel_sent', { id: D.id, to: t.id, kind });
    return true;
  }
  answer(p, m) {
    const D = this.duels.get(str(m.id));
    if (!D || D.on || D.b !== p.id) return this.no(p.id, 'answer', 'gone');
    const a = this.players.get(D.a);
    if (!m.yes || !a) { this.duels.delete(D.id); if (a) this.ev(a.id, 'duel_no', { id: D.id, by: p.id }); return true; }
    if (!this.day()) { this.duels.delete(D.id); return this.no(p.id, 'answer', 'night'); }
    if (this.busy(a) || this.busy(p)) { this.duels.delete(D.id); return this.no(p.id, 'answer', 'busy'); }
    if (p.mv !== 'foot') return this.no(p.id, 'answer', 'dismount');           // he may get down and answer again
    if (a.mv !== 'foot') { this.duels.delete(D.id); return this.no(p.id, 'answer', 'mounted'); }
    if (this.inSabha(a) || this.inSabha(p)) { this.duels.delete(D.id); return this.no(p.id, 'answer', 'sabha'); }
    if (a.away || a.st !== 'ok' || p.st !== 'ok' || R.dist2(a.p, p.p) > DUEL.near * 2) { this.duels.delete(D.id); return this.no(p.id, 'answer', 'far'); }
    D.on = true; D.onT = this.now(); D.at = [(a.p[0] + p.p[0]) / 2, (a.p[1] + p.p[1]) / 2]; D.z = (a.p[2] + p.p[2]) / 2;
    D.bout = R.dist2(D.at, this.V.arena.at) <= this.V.arena.r;      // in the arena: a tournament bout, Drona judges
    for (const x of [a, p]) { x.duel = D.id; x.hp = HIT.hp; x.st = 'ok'; x.adharma = 0; x.unfit = 0; x.upAt = 0; }
    this.ev('*', 'duel_on', { id: D.id, a: a.id, b: p.id, kind: D.kind, bout: D.bout });
    return true;
  }
  yieldBout(p) {
    const D = p.duel && this.duels.get(p.duel); if (!D) return this.no(p.id, 'yield', 'no_bout');
    p.st = 'yielded'; this.endDuel(D, D.a === p.id ? D.b : D.a, 'yield');
    return true;
  }
  endDuel(D, win, why) {
    if (!this.duels.has(D.id)) return;
    this.duels.delete(D.id); D.on = false;
    const lose = win ? (D.a === win ? D.b : D.a) : null;
    for (const id of [D.a, D.b]) { const x = this.players.get(id); if (x) { x.duel = null; x.upAt = this.now() + 4000; } }
    const w = win && this.players.get(win);
    if (w) { w.jaya += DUEL.jaya; w.kirti += D.bout ? 3 : 1; if (D.bout) this.pay(w, 3, 'bout'); }
    this.ev('*', 'duel_end', { id: D.id, win: win || null, lose, why, kind: D.kind, bout: D.bout });
    this.note(`duel_end ${why} ${win}`);
  }

  // ---------------------------------------------------------------- the chariot race on the arena road
  joinRace(p) {
    const V = this.V.race;
    if (!this.day()) return this.no(p.id, 'race', 'night');
    if (this.busy(p)) return this.no(p.id, 'race', 'busy');
    if (p.mv !== 'chariot' && p.mv !== 'horse') return this.no(p.id, 'race', 'mount');
    if (R.dist2(p.p, V.start) > RACE.lobbyR) return this.no(p.id, 'race', 'far');
    if (this.race && this.race.phase !== 'lobby') return this.no(p.id, 'race', 'running');
    if (!this.race) this.race = { phase: 'lobby', ents: new Map(), openT: this.now(), goT: 0, cls: p.mv, results: [] };
    if (this.race.cls !== p.mv) return this.no(p.id, 'race', 'class');       // chariots race chariots, horses horses
    this.race.ents.set(p.id, { post: false, done: false, t: 0, pen: 0, ready: false });
    this.ev('*', 'race_lobby', { ents: [...this.race.ents.keys()], cls: this.race.cls, left: Math.max(0, Math.round(RACE.lobbyS - (this.now() - this.race.openT) / 1000)) });
    return true;
  }
  ready(p) {
    const C = this.race && this.race.ents.has(p.id) ? this.race : this.archery && this.archery.ents.has(p.id) ? this.archery : null;
    if (!C || C.phase !== 'lobby') return this.no(p.id, 'go', 'none');
    C.ents.get(p.id).ready = true;
    if ([...C.ents.values()].every((e) => e.ready)) this.begin(C);
    return true;
  }
  begin(C) {
    const now = this.now();
    if (C === this.race) {
      C.phase = 'count'; C.goT = now + RACE.countS * 1000;
      // behind the line at the conch: one already over it starts three seconds down
      const V = this.V.race, along = unit(V.post[0] - V.start[0], V.post[1] - V.start[1]);
      for (const [id, e] of C.ents) { const q = this.players.get(id); if (q && (q.p[0] - V.start[0]) * along[0] + (q.p[1] - V.start[1]) * along[1] > 0) { e.pen += 3; this.ev('*', 'race_false', { id }); } }
      this.ev('*', 'race_count', { goAt: C.goT, ents: [...C.ents.keys()], cls: C.cls });
    } else {
      C.phase = 'run'; C.goT = now;
      this.ev('*', 'archery_go', { ents: [...C.ents.keys()], bird: this.V.arena.bird, arrows: ARCHERY.arrows });
    }
  }
  raceMove(p, a, b, t0, now) {
    const C = this.race, e = C.ents.get(p.id); if (!e || e.done) return;
    const V = this.V.race, along = unit(V.post[0] - V.start[0], V.post[1] - V.start[1]), line = [-along[1], along[0]];
    if (C.phase === 'count') {
      // over the line before the conch: a false start, three seconds added
      if (R.crossed(a, b, V.start, line, RACE.lineHalf) >= 0 && (b[0] - a[0]) * along[0] + (b[1] - a[1]) * along[1] > 0) { e.pen += 3; this.ev('*', 'race_false', { id: p.id }); }
      return;
    }
    if (C.phase !== 'run') return;
    if (!e.post && R.dist2(b, V.post) <= RACE.postR) { e.post = true; this.ev(p.id, 'race_post', { id: p.id }); }
    if (e.post) {
      const f = R.crossed(a, b, V.start, line, RACE.lineHalf);
      if (f >= 0 && (b[0] - a[0]) * along[0] + (b[1] - a[1]) * along[1] < 0) {
        e.done = true; e.t = Math.round((t0 + (now - t0) * f - C.goT) / 10) / 100 + e.pen;
        this.ev('*', 'race_finish', { id: p.id, t: e.t });
        if ([...C.ents.values()].every((x) => x.done)) this.endRace('done');
      }
    }
  }
  raceFoul(p) {
    const C = this.race, e = C.ents.get(p.id); e.pen += RACE.penS; e.fouls = (e.fouls || 0) + 1;
    if (e.fouls >= RACE.outAfter) {
      e.done = true; e.out = true; this.ev('*', 'race_out', { id: p.id, why: 'speed' });
      if ([...C.ents.values()].every((x) => x.done)) this.endRace('done');
    }
  }
  endRace(why) {
    const C = this.race; if (!C) return;
    const order = [...C.ents.entries()].filter(([, e]) => e.done && !e.out).sort((x, y) => x[1].t - y[1].t).map(([id, e]) => ({ id, t: e.t }));
    const out = [...C.ents.keys()].filter((id) => !order.some((o) => o.id === id));
    order.forEach((o, i) => { const p = this.players.get(o.id); if (!p) return; if (i === 0 && order.length > 1) { p.jaya++; p.kirti += 2; } this.pay(p, [4, 2, 1][i] || 0, 'race'); });
    this.race = null;
    this.ev('*', 'race_end', { order, out, why });
    this.note(`race_end ${order.map((o) => o.id).join(',')}`);
  }

  // ---------------------------------------------------------------- archery at the bird (Drona's test, Adi Parva)
  joinArchery(p) {
    if (!this.day()) return this.no(p.id, 'archery', 'night');
    if (this.busy(p)) return this.no(p.id, 'archery', 'busy');
    if (p.mv !== 'foot') return this.no(p.id, 'archery', 'mount');
    if (R.dist2(p.p, this.V.arena.at) > this.V.arena.r) return this.no(p.id, 'archery', 'far');
    if (this.archery && this.archery.phase !== 'lobby') return this.no(p.id, 'archery', 'running');
    if (!this.archery) this.archery = { phase: 'lobby', ents: new Map(), openT: this.now(), goT: 0 };
    this.archery.ents.set(p.id, { left: ARCHERY.arrows, score: 0, shotT: 0, ready: false });
    this.ev('*', 'archery_lobby', { ents: [...this.archery.ents.keys()] });
    return true;
  }
  shoot(p, m) {
    const C = this.archery, e = C && C.ents.get(p.id), now = this.now();
    if (!e || C.phase !== 'run') return this.no(p.id, 'shoot', 'none');
    if (e.left <= 0) return this.no(p.id, 'shoot', 'empty');
    if (now - e.shotT < ARCHERY.gapS * 1000) { p.cheat.hit++; return this.no(p.id, 'shoot', 'fast'); }
    const o = m.o, v = m.v;
    if (!Array.isArray(o) || !Array.isArray(v) || o.length !== 3 || v.length !== 3 || !R.finite(...o, ...v)) return this.no(p.id, 'shoot', 'bad');
    const sp = Math.hypot(v[0], v[1], v[2]);
    if (sp > ARCHERY.maxV || sp < 5) { p.cheat.hit++; return this.no(p.id, 'shoot', 'speed'); }
    if (R.dist2(o, p.p) > 2.5 || Math.abs(o[2] - (p.p[2] + 1.5)) > 1.5) { p.cheat.origin++; return this.no(p.id, 'shoot', 'origin'); }
    const bird = this.V.arena.bird;
    if (R.dist2(p.p, bird) < ARCHERY.lineM) return this.no(p.id, 'shoot', 'line');
    e.shotT = now; e.left--;
    const q = [bird[0], bird[1], p.p[2] + 4.5];
    const miss = R.arrowMiss(o, v, q), pts = R.ringScore(miss);
    e.score += pts;
    this.ev('*', 'arrow', { by: p.id, pts, miss: r2(Math.min(miss, 99)), score: e.score, left: e.left });
    if ([...C.ents.values()].every((x) => x.left <= 0)) this.endArchery('done');
    return true;
  }
  endArchery(why) {
    const C = this.archery; if (!C) return;
    const order = [...C.ents.entries()].sort((x, y) => y[1].score - x[1].score).map(([id, e]) => ({ id, score: e.score }));
    order.forEach((o, i) => { const p = this.players.get(o.id); if (!p) return; if (i === 0 && o.score > 0 && order.length > 1 && order[1].score < o.score) { p.jaya++; p.kirti += 2; } this.pay(p, i === 0 && o.score > 0 ? 4 : o.score >= 20 ? 2 : 0, 'archery'); });
    this.archery = null;
    this.ev('*', 'archery_end', { order, why });
  }
  quitContest(p) {
    if ((this.race && this.race.ents.has(p.id)) || (this.archery && this.archery.ents.has(p.id))) { this.leaveContests(p.id); this.ev('*', 'quit', { id: p.id }); return true; }
    if (this.contract && this.contract.team.has(p.id)) { this.leaveWork(p); this.ev('*', 'quit', { id: p.id }); return true; }
    return this.no(p.id, 'quit', 'none');
  }

  // out of the work: what he had left waits for him (leaving and joining again is no healing); a fallen one rises soon
  leaveWork(p) {
    const C = this.contract; C.was.set(p.id, p.st === 'down' ? 30 : Math.max(1, p.hp));
    C.team.delete(p.id); p.raise = null; p.upAt = this.now() + 4000;
    if (!C.team.size) this.endContract(false, 'empty');
  }

  // ---------------------------------------------------------------- co-op contracts: bandits, the carts, the village
  startContract(p, m) {
    const kind = str(m.kind), K = row(CONTRACTS, kind);
    if (!K) return this.no(p.id, 'contract', 'kind');
    if (!this.day()) return this.no(p.id, 'contract', 'night');
    if (this.contract) return this.no(p.id, 'contract', 'running');
    if (this.busy(p)) return this.no(p.id, 'contract', 'busy');
    if (!this.inSabha(p)) return this.no(p.id, 'contract', 'sabha');     // contracts are taken at the Sabha
    const team = new Set([p.id]);
    for (const q of this.players.values()) if (q !== p && !q.away && this.inSabha(q) && !this.busy(q)) team.add(q.id);
    const C = { kind, team, bandits: new Map(), wave: 0, startT: this.now(), adharma: new Map(), caps: 0, downs: 0, was: new Map(), came: new Map(), cart: null, store: null, nextWave: 0 };
    this.contract = C;
    for (const id of team) { const q = this.players.get(id); q.hp = HIT.hp; q.st = 'ok'; q.upAt = 0; }
    const V = this.V;
    if (kind === 'raid') this.spawnBandits(V.raid.at, 14, K.bandits + K.perPlayer * (team.size - 1));
    if (kind === 'escort') C.cart = { p: [...V.escort.route[0], 0], seg: 0, hp: 100, done: false, moved: 0, total: this.routeLen() };
    if (kind === 'defend') { C.store = { p: [...V.defend.at, 0], hp: 100 }; C.nextWave = this.now() + 8000; }
    this.ev('*', 'contract_on', { kind, team: [...team], at: kind === 'escort' ? V.escort.route : kind === 'raid' ? V.raid.at : V.defend.at });
    return true;
  }
  joinContract(p) {
    const C = this.contract; if (!C) return this.no(p.id, 'join_contract', 'none');
    if (this.busy(p)) return this.no(p.id, 'join_contract', 'busy');
    if (p.st !== 'ok') return this.no(p.id, 'join_contract', 'down');
    C.team.add(p.id); p.hp = C.was.get(p.id) ?? HIT.hp; p.upAt = 0;
    this.ev('*', 'contract_join', { id: p.id, kind: C.kind, at: this.workAt(C.kind), hp: p.hp });
    return true;
  }
  workAt(kind) { return kind === 'escort' ? this.V.escort.route : kind === 'raid' ? this.V.raid.at : this.V.defend.at; }
  routeLen() { const r = this.V.escort.route; let s = 0; for (let i = 1; i < r.length; i++) s += R.dist2(r[i - 1], r[i]); return s; }
  spawnBandits(at, ring, n) {
    const C = this.contract;
    for (let i = 0; i < n && C.bandits.size < 12; i++) {
      const a = this.rand() * Math.PI * 2, rr = ring * (0.6 + 0.4 * this.rand());
      const b = { id: this.id('b'), bandit: true, p: [r2(at[0] + Math.cos(a) * rr), r2(at[1] + Math.sin(a) * rr), 0], yaw: 0, hp: BANDIT.hp, st: 'fight', hitT: 0, stun: 0, home: [...at] };
      C.bandits.set(b.id, b);
    }
    this.ev('*', 'bandits', { n, wave: C.wave });
  }
  bind(p, m) {
    const C = this.contract, b = C && C.bandits.get(str(m.target));
    if (!b || !C.team.has(p.id)) return this.no(p.id, 'bind', 'who');
    if (p.st !== 'ok') return this.no(p.id, 'bind', 'down');
    if (b.st !== 'yielded') return this.no(p.id, 'bind', 'not_yielded');
    if (R.dist2(p.p, b.p) > BANDIT.bindM) return this.no(p.id, 'bind', 'far');
    b.st = 'bound'; C.caps++;
    this.ev('*', 'bound', { by: p.id, id: b.id });
    return true;
  }
  raise(p, m) {
    const t = this.players.get(str(m.target));
    if (p.st !== 'ok') return this.no(p.id, 'raise', 'down');
    if (!t || t === p || t.st !== 'down' || !this.contract || !this.contract.team.has(t.id)) return this.no(p.id, 'raise', 'who');
    if (R.dist2(p.p, t.p) > DOWN.reviveM) return this.no(p.id, 'raise', 'far');
    t.raise = { by: p.id, t: this.now() };
    this.ev(t.id, 'raising', { by: p.id });
    return true;
  }
  endContract(won, why) {
    const C = this.contract; if (!C) return;
    const K = CONTRACTS[C.kind];
    const pays = {}, need = Math.min(CAME.s, (this.now() - C.startT) / 2000);
    for (const id of C.team) {
      const p = this.players.get(id); if (!p) continue;
      let n = won ? K.pay + C.caps * BANDIT.captureBonus : why === 'sunset' ? C.caps * BANDIT.captureBonus : 0;
      n = Math.max(0, n - 3 * (C.adharma.get(id) || 0));
      if ((C.came.get(id) || 0) < need) n = 0;             // he never came
      else if (won) p.kirti += 2;
      this.pay(p, n, 'contract'); pays[id] = n;
      if (p.st === 'down') { p.st = 'ok'; p.hp = HIT.hp; }
    }
    this.contract = null;
    this.ev('*', 'contract_end', { kind: C.kind, won, why, caps: C.caps, pays });
    this.note(`contract_end ${C.kind} ${won} ${why}`);
  }
  // money: only from the room's own purse.  A page never says how much it has; it is told what it got.
  pay(p, n, why) {
    if (n <= 0) return;
    const gap = row(PAYGAP, why), now = this.now(); if (gap) { if (now - (p.paidT[why] ?? -Infinity) < gap * 1000) return; p.paidT[why] = now; }
    p.purse += n; this.ev(p.id, 'paid', { n, why, purse: p.purse });
  }
  give(p, m) {
    const t = this.players.get(str(m.to)), n = m.n;
    if (!t || t === p) return this.no(p.id, 'give', 'who');
    if (!Number.isInteger(n) || n <= 0 || n > p.purse) { p.cheat.money++; return this.no(p.id, 'give', 'purse'); }
    if (R.dist2(p.p, t.p) > 5) return this.no(p.id, 'give', 'far');
    p.purse -= n; t.purse += n;
    this.ev(p.id, 'gave', { to: t.id, n, purse: p.purse }); this.ev(t.id, 'got', { from: p.id, n, purse: t.purse });
    return true;
  }
  say(p, m) {
    const now = this.now();
    if (!row(R.WORDS, m.w)) return this.no(p.id, 'say', 'word');
    if (now - p.sayT < 2000) return this.no(p.id, 'say', 'soon');
    p.sayT = now; this.ev('*', 'said', { id: p.id, w: m.w });
    return true;
  }
  // the room's maker sends a pestering player away (the server also keeps his address out of this room)
  sendAway(p, m) {
    const t = this.players.get(str(m.target));
    if (p.id !== this.owner) return this.no(p.id, 'send_away', 'owner');
    if (!t || t === p) return this.no(p.id, 'send_away', 'who');
    this.ev(t.id, 'sent_away', { by: p.id });
    this.kick(t.id);
    this.remove(t.id);
    return true;
  }
  devSet(p, m) {
    if (!this.dev) return this.no(p.id, 'dev', 'off');
    if (R.finite(m.hour)) { this.hour = ((m.hour % 24) + 24) % 24; this.clockT = this.now(); }
    return true;
  }

  // ---------------------------------------------------------------- the room's step (the server calls it 20 times a second)
  tick() {
    const now = this.now(); const dt = Math.min(1, Math.max(0, (now - (this.tickT ?? now)) / 1000)); this.tickT = now;
    // the clock: the day passes, the night quicker
    const wasDay = this.day();
    this.hour = (this.hour + (dt / 60) * (wasDay ? DAY.dayHoursPerMin : DAY.nightHoursPerMin)) % 24;
    if (wasDay && !this.day()) this.sunset();
    else if (!wasDay && this.day()) this.ev('*', 'sunrise', { hour: r2(this.hour) });
    // the held places of dropped lines run out; the guard's breath
    for (const p of [...this.players.values()]) {
      if (p.away) { if (now - p.awayT > HOLD.s * 1000) this.remove(p.id); continue; }
      if (p.blk && !p.guardBroken) { p.breath -= GUARD.drain * dt; if (p.breath <= 0) { p.breath = 0; p.guardBroken = true; this.ev('*', 'guard_broken', { id: p.id }); } }
      else { p.breath = Math.min(100, p.breath + GUARD.refill * dt); if (p.guardBroken && p.breath >= GUARD.back) p.guardBroken = false; }
    }
    // the fallen rise after a bout
    for (const p of this.players.values()) if (p.upAt && now >= p.upAt && !p.duel) { p.upAt = 0; if (!this.contract || !this.contract.team.has(p.id) || p.st !== 'down') { p.st = 'ok'; p.hp = HIT.hp; } }
    // bouts: a challenge not answered; one who runs off
    for (const D of [...this.duels.values()]) {
      if (!D.on) { if (now - D.askT > DUEL.askS * 1000) { this.duels.delete(D.id); this.ev(D.a, 'duel_no', { id: D.id, by: D.b, why: 'late' }); } continue; }
      const a = this.players.get(D.a), b = this.players.get(D.b); if (!a || !b) continue;
      // one who runs off, or stands out of reach on a roof, loses; told first
      const off = (x) => R.dist2(x.p, D.at) + Math.abs(x.p[2] - D.z) * 4;
      if (R.dist2(a.p, b.p) > DUEL.leaveM || Math.abs(a.p[2] - b.p[2]) > DUEL.leaveH) {
        const fled = off(a) > off(b) ? a : b;
        if (D.far < DUEL.warnS && D.far + dt >= DUEL.warnS) this.ev(fled.id, 'come_back', { left: DUEL.leaveS - DUEL.warnS });
        D.far += dt;
        if (D.far > DUEL.leaveS) { this.endDuel(D, fled === a ? b.id : a.id, 'fled'); continue; }
      } else D.far = 0;
      // his weapon put away, or on a mount: a while of it and he has yielded
      const close = R.dist2(a.p, b.p) < DUEL.unfitM;
      for (const x of [a, b]) {
        const unfit = close && (x.mv !== 'foot' || (!DUELS[D.kind].bare && !x.drawn)), was = x.unfit;
        x.unfit = Math.max(0, x.unfit + (unfit ? dt : -dt / 4));
        if (was < DUEL.warnS && x.unfit >= DUEL.warnS) this.ev(x.id, x.mv !== 'foot' ? 'get_down' : 'take_arms', { left: DUEL.unfitS - DUEL.warnS });
        if (x.unfit > DUEL.unfitS) { this.endDuel(D, x === a ? b.id : a.id, 'laid_down'); break; }
      }
      if (D.on && now - D.onT > DUEL.maxS * 1000) this.endDuel(D, a.hp === b.hp ? null : a.hp > b.hp ? a.id : b.id, 'time');
    }
    // contests: the lobby's time, the conch, the time limit
    const C = this.race;
    if (C) {
      if (C.phase === 'lobby' && now - C.openT > RACE.lobbyS * 1000) { if (C.ents.size) this.begin(C); else this.race = null; }
      else if (C.phase === 'count' && now >= C.goT) { C.phase = 'run'; for (const id of C.ents.keys()) { const q = this.players.get(id); if (q) q.budget = Math.min(q.budget, SPEED[q.mv] * 0.5); } this.ev('*', 'race_go', { at: C.goT }); }
      else if (C.phase === 'run' && now - C.goT > RACE.maxS * 1000) this.endRace('time');
    }
    const A = this.archery;
    if (A) {
      if (A.phase === 'lobby' && now - A.openT > ARCHERY.lobbyS * 1000) { if (A.ents.size) this.begin(A); else this.archery = null; }
      else if (A.phase === 'run' && now - A.goT > ARCHERY.maxS * 1000) this.endArchery('time');
    }
    if (this.contract) this.stepContract(dt, now);
  }
  sunset() {
    // the conch at sunset: every fight stops (the rules of Kurukshetra; the tournament ended so too)
    for (const D of [...this.duels.values()]) { if (D.on) this.endDuel(D, null, 'sunset'); else this.duels.delete(D.id); }
    if (this.race) this.endRace('sunset');
    if (this.archery) this.endArchery('sunset');
    if (this.contract) this.endContract(false, 'sunset');
    this.ev('*', 'sunset', { hour: r2(this.hour) });
  }
  stepContract(dt, now) {
    const C = this.contract, K = CONTRACTS[C.kind];
    const team = [...C.team].map((id) => this.players.get(id)).filter(Boolean);
    const at = C.cart ? C.cart.p : C.store ? C.store.p : this.V.raid.at;
    for (const p of team) if (!p.away && R.dist2(p.p, at) < CAME.m) C.came.set(p.id, (C.came.get(p.id) || 0) + dt);
    // the fallen: a friend kneels by him (raise) for two seconds; alone he rises after twenty
    for (const p of team) if (p.st === 'down') {
      if (p.raise) { const r = this.players.get(p.raise.by); if (!r || R.dist2(r.p, p.p) > DOWN.reviveM) p.raise = null; else if (now - p.raise.t >= DOWN.reviveS * 1000) { p.st = 'ok'; p.hp = 50; p.raise = null; this.ev('*', 'raised', { id: p.id, by: r.id }); } }
      if (p.st === 'down' && now - p.downT > DOWN.alone * 1000) { p.st = 'ok'; p.hp = 30; this.ev('*', 'raised', { id: p.id, by: null }); }
    }
    if (team.length && team.every((p) => p.st === 'down' || p.away) && team.some((p) => p.st === 'down')) return this.endContract(false, 'fallen');
    if (now - C.startT > 10 * 60 * 1000) return this.endContract(false, 'time');
    // the carts roll on while an escort is near; the bandits come at a third and two thirds of the way
    if (C.cart && !C.cart.done) {
      const near = team.some((p) => p.st === 'ok' && R.dist2(p.p, C.cart.p) < 25);
      const fighting = [...C.bandits.values()].some((b) => b.st === 'fight' && R.dist2(b.p, C.cart.p) < 15);
      if (near && !fighting) this.rollCart(C.cart, 2.2 * dt);
      const f = C.cart.moved / C.cart.total;
      if (C.wave < K.waves && f > (C.wave + 1) / (K.waves + 1)) { C.wave++; const ahead = this.cartAhead(C.cart, 30); this.spawnBandits(ahead, 10, K.bandits + K.perPlayer * (team.length - 1)); }
      if (C.cart.hp <= 0) return this.endContract(false, 'cart');
      if (C.cart.done && ![...C.bandits.values()].some((b) => b.st === 'fight')) return this.endContract(true, 'arrived');
    }
    if (C.store) {
      if (C.wave < K.waves && now >= C.nextWave) {
        C.wave++; C.nextWave = now + 25000;
        const a = this.rand() * Math.PI * 2; this.spawnBandits([C.store.p[0] + Math.cos(a) * 55, C.store.p[1] + Math.sin(a) * 55], 8, K.bandits + K.perPlayer * (team.length - 1));
      }
      if (C.store.hp <= 0) return this.endContract(false, 'store');
      if (C.wave >= K.waves && ![...C.bandits.values()].some((b) => b.st === 'fight')) return this.endContract(true, 'held');
    }
    // the bandits: go for the nearest fighter in sight, else for the carts or the store; strike when in reach
    for (const b of C.bandits.values()) {
      if (b.st !== 'fight') continue;
      if (b.stun > 0) { b.stun -= dt; continue; }
      let tgt = null, td = BANDIT.sight;
      for (const p of team) { if (p.st !== 'ok' || p.away) continue; const d = R.dist2(b.p, p.p); if (d < td) { td = d; tgt = p; } }
      const thing = C.cart || C.store;
      if (thing && (!tgt || td > 8)) { tgt = thing; td = R.dist2(b.p, thing.p); }
      if (!tgt) continue;
      const u = unit(tgt.p[0] - b.p[0], tgt.p[1] - b.p[1]);
      b.yaw = r3(Math.atan2(u[0], -u[1]));
      if (td > BANDIT.reach - 0.3) { const s = Math.min(BANDIT.speed * dt, td - (BANDIT.reach - 0.4)); b.p = [r2(b.p[0] + u[0] * s), r2(b.p[1] + u[1] * s), tgt.p[2] || 0]; }
      if (td <= BANDIT.reach && now - b.hitT >= BANDIT.gapS * 1000) {
        b.hitT = now;
        if (tgt === thing) { thing.hp = Math.max(0, thing.hp - BANDIT.dmg); this.ev('*', 'hurt_thing', { by: b.id, hp: thing.hp }); continue; }
        let dmg = BANDIT.dmg, blk = false;
        if (tgt.blk && !tgt.guardBroken) { const f = R.fwdOf(tgt.yaw); if (-(f[0] * u[0] + f[1] * u[1]) > 0.5) { dmg *= HIT.blockCut; blk = true; } }
        tgt.hp = Math.max(0, r2(tgt.hp - dmg));
        if (tgt.hp <= 0) { tgt.st = 'down'; tgt.downT = now; }
        this.ev('*', 'hurt', { by: b.id, to: tgt.id, dmg: r2(dmg), hp: tgt.hp, blk, st: tgt.st });
      }
    }
    if (C.kind === 'raid' && ![...C.bandits.values()].some((b) => b.st === 'fight')) {
      // the raid is over when no bandit fights on; those who yielded and were not bound slip away
      return this.endContract(true, 'routed');
    }
  }
  rollCart(c, s) {
    const r = this.V.escort.route;
    while (s > 0 && c.seg < r.length - 1) {
      const to = r[c.seg + 1], d = R.dist2(c.p, to);
      if (d <= s) { c.p = [to[0], to[1], 0]; c.seg++; s -= d; c.moved += d; }
      else { const u = unit(to[0] - c.p[0], to[1] - c.p[1]); c.p = [r2(c.p[0] + u[0] * s), r2(c.p[1] + u[1] * s), 0]; c.moved += s; s = 0; }
    }
    if (c.seg >= r.length - 1) c.done = true;
  }
  cartAhead(c, m) {
    const r = this.V.escort.route, to = r[Math.min(r.length - 1, c.seg + 1)], u = unit(to[0] - c.p[0], to[1] - c.p[1]);
    return [c.p[0] + u[0] * m, c.p[1] + u[1] * m];
  }

  // ---------------------------------------------------------------- what each page is told, 10 times a second
  snapshot(forId) {
    const me = this.players.get(forId);
    const ps = [...this.players.values()].filter((p) => !p.away).map((p) => [p.id, p.p[0], p.p[1], p.p[2], p.yaw, p.mv, p.w, p.drawn ? 1 : 0, p.blk ? 1 : 0, Math.round(p.hp), p.st, p.at || '']);
    const C = this.contract;
    const bs = C ? [...C.bandits.values()].filter((b) => b.st !== 'gone').map((b) => [b.id, b.p[0], b.p[1], b.p[2], b.yaw, Math.round(b.hp), b.st, b.hitT]) : [];
    const thing = C && (C.cart || C.store);
    return { t: 'snap', now: this.now(), hour: r2(this.hour), ack: me ? me.seq : 0, ps, bs, th: thing ? [thing.p[0], thing.p[1], Math.round(thing.hp), C.cart ? 'cart' : 'store'] : null };
  }
  board(forId) {
    const own = forId === this.owner;          // what a page was refused is for the room's maker only
    return [...this.players.values()].map((p) => ({ id: p.id, name: p.name, kingdom: p.kingdom, jaya: p.jaya, kirti: p.kirti, purse: p.id === forId ? p.purse : undefined, away: p.away, owner: p.id === this.owner, cheat: own && p.id !== this.owner ? { ...p.cheat } : undefined }));
  }
}
