// The work the players take on together at the Sabha (doc 19): the bandit raid, the escort of the carts and the guard of
// the village's grain.  These are the Room's own methods, kept in a file of their own (room.js adds them to the class).
// The bandits fight as men do: two at the most go for one player while the others circle and wait, a blow is drawn back
// where all can see it before it lands (so it can be dodged, turned or stepped out of), and when their chief yields the
// rest lose heart.  One who yields is spared and bound (dharma-yuddha).
import * as R from './rules.js';

const { HIT, CONTRACTS, BANDIT, BANDITS, DOWN, CAME, HANDS, FIRE, CAPTIVE, JAM, CALL, HONOURS, AGAIN } = R;
const r2 = (x) => Math.round(x * 100) / 100, r3 = (x) => Math.round(x * 1000) / 1000;
const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
const str = (x) => (typeof x === 'string' ? x.slice(0, 40) : '');
const row = (table, k) => (typeof k === 'string' && Object.hasOwn(table, k) ? table[k] : null);
const outside = (q, c, r) => { const d = R.dist2(q, c); if (d >= r) return q; const u = d > 0.01 ? unit(q[0] - c[0], q[1] - c[1]) : [1, 0]; return [c[0] + u[0] * r, c[1] + u[1] * r]; };
const inside = (q, c, r) => { const d = R.dist2(q, c); if (d <= r) return q; const u = unit(q[0] - c[0], q[1] - c[1]); return [c[0] + u[0] * r, c[1] + u[1] * r]; };
const SIDES = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];

export const Work = {
  workAt(kind) { return kind === 'escort' ? this.V.escort.route : kind === 'raid' ? this.V.raid.at : this.V.defend.at; },
  startContract(p, m) {
    const kind = str(m.kind), K = row(CONTRACTS, kind);
    if (!K) return this.no(p.id, 'contract', 'kind');
    if (!this.day()) return this.no(p.id, 'contract', 'night');
    if (this.contract) return this.no(p.id, 'contract', 'running');
    if (this.busy(p)) return this.no(p.id, 'contract', 'busy');
    // work is taken at the Sabha; or the same once more, where it has just ended, by those who were in it
    const L = this.lastWork, again = !!L && L.kind === kind && L.team.has(p.id) && this.now() - L.t < AGAIN.s * 1000 && R.dist2(p.p, L.at) < AGAIN.m;
    if (!this.inSabha(p) && !again) return this.no(p.id, 'contract', 'work_sabha');
    const here = (q) => this.inSabha(q) || (again && L.team.has(q.id) && R.dist2(q.p, L.at) < AGAIN.m);
    const team = new Set([p.id]);
    for (const q of this.players.values()) if (q !== p && !q.away && !q.dnd && here(q) && !this.busy(q)) team.add(q.id);
    const V = this.V;
    const C = { kind, team, bandits: new Map(), wave: 0, of: K.waves.length, startT: this.now(), restT: 0, adharma: new Map(), caps: 0, more: null, was: new Map(), came: new Map(), cart: null, store: null, begun: false, jobs: new Map(), tally: new Map(), yields: 0, freed: 0, held: 0, jam: 0, callT: 0, call: null };
    this.contract = C; const hp = K.hp && Math.round(K.hp * (1 + 0.1 * (team.size - 1)));
    for (const id of team) { const q = this.players.get(id); q.hp = HIT.hp; q.st = 'ok'; q.upAt = 0; q.hand = null; q.pot = false; }
    if (kind === 'escort') C.cart = { p: [...V.escort.route[0], 0], seg: 0, hp, max: hp, done: false, moved: 0, total: this.routeLen() };
    if (kind === 'defend') { C.store = { p: [...V.defend.at, 0], hp, max: hp }; this.job('well', V.defend.well); }
    this.ev('*', 'contract_on', { kind, team: [...team], at: this.workAt(kind), of: C.of });
    return true;
  },
  joinContract(p) {
    const C = this.contract; if (!C) return this.no(p.id, 'join_contract', 'none');
    if (this.busy(p)) return this.no(p.id, 'join_contract', 'busy');
    if (p.st !== 'ok') return this.no(p.id, 'join_contract', 'down');
    C.team.add(p.id); p.hp = C.was.get(p.id) ?? HIT.hp; p.upAt = 0;
    this.ev('*', 'contract_join', { id: p.id, kind: C.kind, at: this.workAt(C.kind), hp: p.hp, wave: C.wave, of: C.of });
    return true;
  },
  // out of the work: what he had left waits for him (leaving and joining again is no healing); a fallen one rises soon
  leaveWork(p) {
    const C = this.contract; C.was.set(p.id, p.st === 'down' ? 30 : Math.max(1, p.hp));
    C.team.delete(p.id); p.raise = null; p.hand = null; p.pot = false; p.upAt = this.now() + 4000;
    if (!C.team.size) this.endContract(false, 'empty');
  },
  routeLen() { const r = this.V.escort.route; let s = 0; for (let i = 1; i < r.length; i++) s += R.dist2(r[i - 1], r[i]); return s; },

  // ---------------------------------------------------------------- the waves
  fighters() { return [...this.contract.bandits.values()].filter((b) => b.st === 'fight'); },
  // those who are really at the work: the waves are sized for them, not for one who stands idle in the Sabha
  hands(at) { let n = 0; for (const id of this.contract.team) { const p = this.players.get(id); if (p && !p.away && R.dist2(p.p, at) < 120) n++; } return Math.max(1, n); },
  nextWave(at, from, ring) {
    const C = this.contract, W = CONTRACTS[C.kind].waves[C.wave], n = this.hands(at) - 1; C.wave++; C.restT = 0;
    const kinds = []; for (const [k, base, per] of W) for (let i = 0; i < Math.round(base + per * n); i++) kinds.push(k);
    const kinds0 = [...kinds];
    this.ev('*', 'wave', { n: C.wave, of: C.of, chief: kinds.includes('chief'), torch: kinds.includes('torch'), from: this.sideOf(at, from) });
    C.more = { from, ring, kinds, n }; this.spawnBandits();
    if (C.kind === 'raid' && C.wave === CAPTIVE.wave) this.takeCaptives(at);
    if (C.wave === C.of && kinds0.includes('chief')) C.callT = this.now() + CALL.lateS * 1000;
  },
  sideOf(at, from) { const a = Math.atan2(from[0] - at[0], from[1] - at[1]); return SIDES[Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8]; },
  // the wave comes; of a great one the rest wait in the trees till there is room (BANDIT.most on their feet at once)
  spawnBandits() {
    const C = this.contract, { from: at, ring, kinds, n: more } = C.more; let n = 0, room = BANDIT.most - this.fighters().length;
    while (kinds.length && n < room) {
      const kind = kinds.shift(), T = BANDITS[kind], a = (n / Math.min(room, kinds.length + n + 1)) * Math.PI * 2 + this.rand(), rr = ring * (0.6 + 0.4 * this.rand());
      const hp = Math.round(T.hp * (1 + more * (T.guard ? 0.3 : BANDIT.tougher)));
      const b = { id: this.id('b'), bandit: true, kind, p: [r2(at[0] + Math.cos(a) * rr), r2(at[1] + Math.sin(a) * rr), this.groundBy(at, 0)], yaw: 0, hp, max: hp, st: 'fight', hard: more ? 1 + more * BANDIT.harder : BANDIT.alone, act: '', actT: 0, hitT: 0, readyT: this.now() + 800 + this.rand() * 1500, side: n % 2 ? 1 : -1, foe: null, outT: 0 };
      C.bandits.set(b.id, b); n++;
    }
    if (!kinds.length) C.more = null;
    this.ev('*', 'bandits', { n, wave: C.wave });
  },
  setAct(b, act) { b.act = act; b.actT = this.now(); },

  // ---------------------------------------------------------------- a player's blow at a bandit
  strikeBandit(p, b, W, kind) {
    const C = this.contract, now = this.now();
    if (!C || !C.team.has(p.id)) return this.no(p.id, 'hit', 'not_team');
    if (b.st === 'yielded' && now - b.outT < 1000) return this.no(p.id, 'hit', 'gone');       // the blow was on its way when he knelt
    if (b.st === 'yielded') { p.adharma++; C.adharma.set(p.id, (C.adharma.get(p.id) || 0) + 1); this.ev(p.id, 'adharma', { by: p.id, why: 'adharma_yielded' }); return this.no(p.id, 'hit', 'adharma_yielded'); }
    if (b.st !== 'fight') return this.no(p.id, 'hit', 'gone');
    // the chief has called one of them out: nobody strikes while he asks, and then one fights one
    const D = C.call;
    if (D && !D.on) return this.no(p.id, 'hit', 'parley');
    if (D && (b.id === D.chief) !== (p.id === D.to)) return this.no(p.id, 'hit', 'adharma_one');
    this.handsOff(p, true);          // he who strikes lets go of what he held
    const T = BANDITS[b.kind], heavy = kind === 'heavy';
    // the chief guards himself between his own blows: strike him as he recovers, or with a heavy blow
    const guard = T.guard && b.act === '' && now >= b.readyT - 400 && !heavy;
    const dmg = r2(W.dmg[heavy ? 1 : 0] * (guard ? 0.35 : 1));
    b.hp = Math.max(0, r2(b.hp - dmg));
    // a man is thrown off his blow; the chief only by a heavy one
    if (!guard && (!T.guard || heavy)) { this.setAct(b, 'stun'); b.readyT = Math.max(b.readyT, now + 900); }
    b.foe = p.id;
    if (b.hp <= 0) b.st = 'down';
    else if (b.hp <= T.yieldAt) b.st = 'yielded';          // he throws down his weapon and kneels: spare him, bind him
    if (b.st !== 'fight') {
      b.act = ''; b.outT = now; this.count(p.id, 'beat'); if (b.st === 'yielded') C.yields++;
      if (D && D.on && b.id === D.chief) this.wonCall(p, b); else if (b.kind === 'chief') this.loseHeart(b);
    }
    this.ev('*', 'hit', { by: p.id, to: b.id, dmg, hp: b.hp, kind, st: b.st, blk: guard });
    if (D && D.on && b.st === 'fight' && !D.half && b.hp < b.max / 2) { D.half = true; this.ev('*', 'earnest', { id: b.id }); }
    return true;
  },
  // their chief is down: half of the rest throw down their weapons, the others fight on
  loseHeart(chief) {
    let n = 0; const D = this.contract.call; for (const b of this.fighters()) if (b !== chief && !(D && b.id === D.chief) && n++ % 2 === 0) this.kneel(b);        // (not he who fights in the ring)
    this.ev('*', 'chief_down', { id: chief.id, yielded: Math.ceil(n / 2) });
  },
  kneel(b) { b.st = 'yielded'; b.act = ''; b.outT = this.now(); this.contract.yields++; },
  // what each of them did, for the word at the end
  count(id, k, n = 1) { const T = this.contract.tally; if (!T.has(id)) T.set(id, { beat: 0, bound: 0, raised: 0, hands: 0, water: 0, duel: 0 }); T.get(id)[k] += n; },
  bind(p, m) {
    const C = this.contract, b = C && C.bandits.get(str(m.target));
    if (!b || !C.team.has(p.id)) return this.no(p.id, 'bind', 'who');
    if (p.st !== 'ok') return this.no(p.id, 'bind', 'down');
    if (b.st !== 'yielded') return this.no(p.id, 'bind', 'not_yielded');
    if (R.dist2(p.p, b.p) > BANDIT.bindM) return this.no(p.id, 'bind', 'far');
    b.st = 'bound'; b.outT = this.now(); C.caps++; this.count(p.id, 'bound');
    this.ev('*', 'bound', { by: p.id, id: b.id, caps: C.caps });
    return true;
  },
  raise(p, m) {
    const t = this.players.get(str(m.target));
    if (p.st !== 'ok') return this.no(p.id, 'raise', 'down');
    if (!t || t === p || t.st !== 'down' || !this.contract || !this.contract.team.has(t.id)) return this.no(p.id, 'raise', 'who');
    if (R.dist2(p.p, t.p) > DOWN.reviveM) return this.no(p.id, 'raise', 'far');
    t.raise = { by: p.id, t: this.now() };
    this.ev(t.id, 'raising', { by: p.id });
    return true;
  },
  // won: those who still kneel may be bound first (BANDIT.endS), then the pay
  wonContract(why, now) {
    const C = this.contract;
    if (![...C.bandits.values()].some((b) => b.st === 'yielded')) return this.endContract(true, why);
    if (!C.wonT) { C.wonT = now; for (const b of C.bandits.values()) if (b.st === 'yielded') b.outT = now; this.ev('*', 'bind_them', { s: BANDIT.endS }); }
    if (now - C.wonT > BANDIT.endS * 1000) this.endContract(true, why);
  },
  endContract(won, why) {
    const C = this.contract; if (!C) return;
    const K = CONTRACTS[C.kind], thing = C.cart || C.store;
    // the reward for the bound is shared by the team; the honours are one nishka each for every one of them
    const caps = Math.min(BANDIT.captureMost, Math.round((C.caps * BANDIT.captureBonus) / Math.max(1, C.team.size)));
    const pays = {}, need = Math.min(CAME.s, (this.now() - C.startT) / 2000);
    const has = { word: () => !!C.word, mercy: () => C.yields > 0 && C.caps * 3 >= C.yields * 2 && !C.adharma.size, freed: () => C.held > 0 && C.freed === C.held, whole: () => !!thing && thing.hp >= thing.max * 0.8 };
    const honours = won ? HONOURS[C.kind].filter((k) => has[k]()) : [], tally = this.praise().filter((x) => won || x[1] !== 'stood');        // (lost: no praise for one who did nothing)
    for (const id of C.team) {
      const p = this.players.get(id); if (!p) continue;
      let n = won ? K.pay + honours.length + caps : why === 'sunset' ? caps : 0;
      n = Math.max(0, n - 3 * (C.adharma.get(id) || 0));
      if ((C.came.get(id) || 0) < need) n = 0;             // he never came
      else if (won) p.kirti += 2;
      this.pay(p, n, 'contract'); pays[id] = n;
      p.raise = null; p.hand = null; p.pot = false; if (p.st === 'down') p.st = 'ok'; p.hp = HIT.hp;
    }
    this.lastWork = { kind: C.kind, t: this.now(), team: new Set(C.team), at: [...(thing ? thing.p : this.V.raid.at)] };
    this.contract = null;
    this.ev('*', 'contract_end', { kind: C.kind, won, why, caps: C.caps, pays, honours, all: HONOURS[C.kind], tally, s: Math.round((this.now() - (C.beginT || C.startT)) / 1000) });
    this.note(`contract_end ${C.kind} ${won} ${why}`);
  },
  // a word of praise for each, as far as they go not the same for two: help and mercy are named before blows
  praise() {
    const C = this.contract, ORDER = ['duel', 'raised', 'water', 'hands', 'bound', 'beat'], left = [...C.team].filter((id) => (C.came.get(id) || 0) > 0 && this.players.has(id)), out = [];
    const best = (k) => { let b = null; for (const id of left) { const t = C.tally.get(id); if (t && t[k] > (b ? C.tally.get(b)[k] : 0)) b = id; } return b; };
    while (left.length) {
      const before = left.length;
      for (const k of ORDER) { const id = best(k); if (id) { left.splice(left.indexOf(id), 1); out.push([id, k, C.tally.get(id)[k]]); } }
      if (left.length === before) { for (const id of left) out.push([id, 'stood', 0]); break; }
    }
    return out;
  },

  // ---------------------------------------------------------------- the step of the work
  stepContract(dt, now) {
    const C = this.contract, K = CONTRACTS[C.kind];
    const team = [...C.team].map((id) => this.players.get(id)).filter(Boolean);
    const at = C.cart ? C.cart.p : C.store ? C.store.p : this.V.raid.at;
    for (const p of team) if (!p.away && R.dist2(p.p, at) < CAME.m) C.came.set(p.id, (C.came.get(p.id) || 0) + dt);
    // the fallen: a friend kneels by him (raise) for two seconds; alone he rises after twenty
    for (const p of team) if (p.st === 'down') {
      if (p.raise) { const r = this.players.get(p.raise.by); if (!r || r.st !== 'ok' || R.dist2(r.p, p.p) > DOWN.reviveM) p.raise = null; else if (now - p.raise.t >= DOWN.reviveS * 1000) { p.st = 'ok'; p.hp = 50; p.raise = null; this.count(r.id, 'raised'); this.ev('*', 'raised', { id: p.id, by: r.id }); } }
      if (p.st === 'down' && now - p.downT > DOWN.alone * 1000) { p.st = 'ok'; p.hp = C.alone ? 60 : 30; this.ev('*', 'raised', { id: p.id, by: null }); }
    }
    // lost when all who are at the work lie fallen (one who idles elsewhere does not keep it alive)
    const there = team.filter((p) => !p.away && R.dist2(p.p, at) < 120);
    if (there.length && there.every((p) => p.st === 'down')) {
      // nobody is left to raise them: once in a work the one who fell last rises by himself
      if (C.alone && now > C.alone + 6000) return this.endContract(false, 'fallen');
      if (!C.alone) { const p = there.reduce((x, y) => (y.downT > x.downT ? y : x)); C.alone = now; p.downT = now - (DOWN.alone - 5) * 1000; this.ev(p.id, 'second_wind', { s: 5 }); }
    }
    if (now - C.startT > K.maxS * 1000) return this.endContract(false, 'time');
    // it begins when the first of them is there
    if (!C.begun) { if (there.some((p) => R.dist2(p.p, at) < 45)) { C.begun = true; C.beginT = now; C.restT = now + (C.kind === 'raid' ? 0 : 6000); } else return; }
    // those out of the fight: the bound are led away, the unbound slip off into the trees
    for (const b of [...C.bandits.values()]) {
      if (b.st === 'yielded' && now - b.outT > BANDIT.slipS * 1000) { b.st = 'gone'; this.ev('*', 'slipped', { id: b.id }); }
      if (b.st === 'gone' || ((b.st === 'bound' || b.st === 'down') && now - b.outT > BANDIT.lieS * 1000)) C.bandits.delete(b.id);
    }
    if (C.more && this.fighters().length <= BANDIT.most - 3) this.spawnBandits();
    const left = this.fighters().length;
    this.stepHands(dt, now, team); this.stepCall(dt, now, team);
    if (C.kind === 'raid') {
      if (!left && C.wave >= C.of) return this.wonContract('routed', now);
      if (!left && !C.restT) { C.restT = now + K.restS * 1000; if (C.wave) this.rest(team, K.restS); }
      if (!left && now >= C.restT && C.wave < C.of) { const a = this.rand() * Math.PI * 2; this.nextWave(at, [at[0] + Math.cos(a) * 26, at[1] + Math.sin(a) * 26], 6); }
    }
    if (C.cart && !C.cart.done) {
      const near = team.filter((p) => p.st === 'ok' && !p.away && R.dist2(p.p, C.cart.p) < 25).length;
      const held = this.fighters().some((b) => R.dist2(b.p, C.cart.p) < 15);
      // half way on a wheel comes off in the ruts, and while they lift it the next of them come, from behind
      if (!C.jam && C.wave === JAM.wave && C.cart.moved / C.cart.total > JAM.at && !held) { C.jam = now; this.job('wheel', C.cart.p); this.ev('*', 'jam'); }
      if (C.jam && C.wave === JAM.wave && now - C.jam > JAM.ambushS * 1000) this.nextWave(C.cart.p, this.cartAhead(C.cart, -30), 8);
      const stuck = [...C.jobs.values()].some((j) => j.kind === 'wheel');
      // two or more at the wheels: a little quicker
      if (near && !held && !stuck && !C.call) this.rollCart(C.cart, (near > 1 ? 2.6 : 2.2) * dt);
      const f = C.cart.moved / C.cart.total;
      if (C.wave < C.of && C.wave !== JAM.wave && !stuck && f > (C.wave + 1) / (C.of + 1)) this.nextWave(C.cart.p, this.cartAhead(C.cart, 32), 9);
    }
    if (C.cart) {
      if (C.cart.hp <= 0) return this.endContract(false, 'cart');
      if (C.cart.done && !left) return this.wonContract('arrived', now);
    }
    if (C.store) {
      if (C.store.hp <= 0) return this.endContract(false, 'store');
      if (!left && C.wave >= C.of) return this.wonContract('held', now);
      if (!left && !C.restT) { C.restT = now + K.restS * 1000; this.rest(team, K.restS); }
      // the next wave when this one is beaten, or anyway after a while
      if (C.wave < C.of && ((!left && now >= C.restT) || (C.wave && now - C.waveT > K.lateS * 1000))) { C.waveT = now; const a = this.rand() * Math.PI * 2; this.nextWave(at, [at[0] + Math.cos(a) * 50, at[1] + Math.sin(a) * 50], 7); }
      // the fires eat it till water is poured on them
      for (const j of C.jobs.values()) if (j.kind === 'fire') C.store.hp = Math.max(0, C.store.hp - FIRE.burn * dt);
    }
    this.stepBandits(dt, now, team);
  },
  // a breath between two waves: some prana back
  rest(team, s) { for (const p of team) if (p.st === 'ok' && !p.away) p.hp = Math.min(HIT.hp, p.hp + BANDIT.restHp); this.ev('*', 'rest', { s, hp: BANDIT.restHp }); },

  // the height of the ground here: the server has no map of it, so it is where the nearest of the team stands (else as it was)
  groundBy(at, was) { let d = 60, z = was; for (const id of this.contract.team) { const p = this.players.get(id); if (!p || p.away) continue; const e = R.dist2(at, p.p); if (e < d) { d = e; z = p.p[2] || 0; } } return z; },

  stepBandits(dt, now, team) {
    const C = this.contract, thing = C.cart || C.store, all = this.fighters();
    const onto = new Map();                  // how many are at each player now
    for (const b of all) if (b.foe && b.turn) onto.set(b.foe, (onto.get(b.foe) || 0) + 1);
    // the chief's call: all stand back while he asks; then he and the called one alone, and with nobody else on his feet his men look on
    const D = C.call, champ = D && D.on ? this.players.get(D.to) : null, watch = !!champ && !team.some((p) => p !== champ && p.st === 'ok' && !p.away && R.dist2(p.p, D.ring.at) < BANDIT.sight);
    for (const b of all) {
      if (D && (!D.on || (watch && b.id !== D.chief))) { this.standBack(b, D, dt, now, team); continue; }
      const T = BANDITS[b.kind], away = b.actT, called = !!D && b.id === D.chief;
      if (b.act === 'stun') { if (now - away < 600) continue; b.act = ''; }
      // whom: a torch goes for the store or the cart; another for the nearest player in sight, or the thing if none is near
      let tgt = null, td = BANDIT.sight;
      if (called) { tgt = champ; td = 0; }
      else if (!T.burns) for (const p of team) { if (p === champ || p.st !== 'ok' || p.away) continue; const d = R.dist2(b.p, p.p) - (b.foe === p.id ? 2 : 0); if (d < td) { td = d; tgt = p; } }
      if (b.post) { if (!C.jobs.has(b.post) || (tgt && td < CAPTIVE.seeM)) b.post = null; else { tgt = null; } }          // he guards the herdsman till one comes near
      if (thing && !called && (T.burns || !tgt || td > 10)) tgt = thing;
      const foe = tgt && tgt !== thing ? tgt.id : null; if (foe !== b.foe) { if (b.turn) onto.set(b.foe, (onto.get(b.foe) || 1) - 1); b.foe = foe; b.turn = false; }
      if (b.act === 'wind') {
        if (now - b.actT < T.windS * 1000) continue;          // the blow is drawn back: he stands, and does not turn after his foe
        this.setAct(b, ''); b.hitT = now; b.readyT = now + T.gapS * 1000 * (0.85 + 0.5 * this.rand()); b.turn = false;
        // in the ring, below half his prana, he fights in earnest: now and then a second blow follows on the first
        if (called && b.hp < b.max / 2) b.readyT = now + (!b.twice && this.rand() < CALL.twice ? 350 : T.gapS * 800); b.twice = called && b.readyT - now < 400;
        this.banditBlow(b, T, b.aim, now, thing); if (!this.contract) return;
        continue;
      }
      if (!tgt) continue;
      const to = tgt === thing ? this.thingAt(b.p) : tgt.p, u = unit(to[0] - b.p[0], to[1] - b.p[1]), d = R.dist2(b.p, to), reach = T.reach + (tgt === thing && C.store ? 1.2 : 0);
      b.yaw = r3(Math.atan2(u[0], -u[1]));
      // two at the most press one player; the rest keep a spear's length off and go round him
      if (foe && !b.turn && now >= b.readyT && (onto.get(foe) || 0) < BANDIT.atOnce) { b.turn = true; onto.set(foe, (onto.get(foe) || 0) + 1); }
      if (T.burns && C.store && !b.threw && d < FIRE.throwM) { b.threw = true; this.setAct(b, 'wind'); b.aim = null; this.lightFire(b); continue; }      // near enough: he throws a brand on the thatch
      const press = tgt === thing || b.turn, want = press ? reach - 0.4 : BANDIT.ringM;
      const v = (d > 9 ? T.run : T.walk) * dt; let mv;
      if (d > want + 0.15) mv = [u[0] * Math.min(v, d - want), u[1] * Math.min(v, d - want)];
      else if (!press && d < want - 0.5) mv = [-u[0] * v * 0.6, -u[1] * v * 0.6];
      else mv = press ? [0, 0] : [-u[1] * b.side * v * 0.45, u[0] * b.side * v * 0.45];
      // not into one another
      for (const o of all) if (o !== b) { const e = R.dist2(b.p, o.p); if (e < 1.1) { const w = e > 0.01 ? unit(b.p[0] - o.p[0], b.p[1] - o.p[1]) : [b.side, 0]; mv = [mv[0] + w[0] * v * 0.7, mv[1] + w[1] * v * 0.7]; } }
      let q = [b.p[0] + mv[0], b.p[1] + mv[1]];
      if (D) q = called ? inside(q, D.ring.at, D.ring.r - 0.6) : outside(q, D.ring.at, D.ring.r + 0.8);
      if (thing) q = outside(q, this.thingAt(q), C.store ? 2.3 : 1.25);      // round the store and the carts, not through them
      b.p = [r2(q[0]), r2(q[1]), foe ? tgt.p[2] || 0 : this.groundBy(b.p, b.p[2])];
      if (press && d <= reach && now >= b.readyT) { this.setAct(b, 'wind'); b.aim = tgt; }
    }
  },
  // the blow lands where he aimed it: on one still in reach and in front of him who has not dodged
  banditBlow(b, T, tgt, now, thing) {
    if (!tgt) return;
    if (tgt === thing) { if (R.dist2(b.p, this.thingAt(b.p)) <= T.reach + 1.6) { thing.hp = Math.max(0, thing.hp - T.burn); if (T.burns && this.contract.store && this.rand() < FIRE.chance) this.lightFire(b); this.ev('*', 'hurt_thing', { by: b.id, hp: Math.round((thing.hp / thing.max) * 100) }); } return; }
    const D = this.contract.call; if (D && (!D.on || (tgt.id === D.to) !== (b.id === D.chief))) return;           // called out meanwhile: not his man
    if (tgt.st !== 'ok' || tgt.away) return;
    const u = unit(tgt.p[0] - b.p[0], tgt.p[1] - b.p[1]), f = R.fwdOf(b.yaw);
    if (R.dist2(b.p, tgt.p) > T.reach + 0.25 || f[0] * u[0] + f[1] * u[1] < 0.4) { this.ev('*', 'miss', { by: b.id, to: tgt.id }); return; }
    const how = this.guardOf(tgt, b.p, now);
    if (how === 'dodge') { this.ev('*', 'dodged', { by: b.id, to: tgt.id }); return; }
    if (how === 'parry') { this.setAct(b, 'stun'); b.actT = now + 600; b.readyT = now + 2200; this.ev('*', 'parry', { by: b.id, to: tgt.id }); return; }
    const dmg = r2(T.dmg * (b.hard || 1) * (how === 'block' ? HIT.blockCut : 1));
    tgt.hp = Math.max(0, r2(tgt.hp - dmg)); if (how !== 'block') this.handsOff(tgt, true);
    if (tgt.hp <= 0) { tgt.st = 'down'; tgt.downT = now; tgt.raise = null; }
    this.ev('*', 'hurt', { by: b.id, to: tgt.id, dmg, hp: tgt.hp, blk: how === 'block', st: tgt.st });
  },

  // ---------------------------------------------------------------- the hands: a wheel, a fire, a tied man
  job(kind, at) { const j = { id: this.id('j'), kind, p: [r2(at[0]), r2(at[1])], k: 0, n: 0, till: 0 }; this.contract.jobs.set(j.id, j); return j; },
  takeCaptives(at) {
    const C = this.contract, many = this.hands(at) >= CAPTIVE.manyAt ? 2 : 1, a = this.rand() * Math.PI * 2, men = this.fighters();
    for (let i = 0; i < many; i++) {
      const q = [at[0] + Math.cos(a + i * Math.PI) * CAPTIVE.m, at[1] + Math.sin(a + i * Math.PI) * CAPTIVE.m], j = this.job('free', q); j.till = this.now() + CAPTIVE.tillS * 1000; C.held++;
      for (const b of men.splice(0, CAPTIVE.guards - i)) { const s = b.side * 1.8; b.p = [r2(q[0] + Math.cos(a) * s), r2(q[1] + Math.sin(a) * s), b.p[2]]; b.post = j.id; }
    }
    this.ev('*', 'captive', { n: many, s: CAPTIVE.tillS });
  },
  lightFire(b) {
    const C = this.contract, fires = [...C.jobs.values()].filter((j) => j.kind === 'fire'); if (fires.length >= FIRE.most) return;
    const u = unit(b.p[0] - C.store.p[0], b.p[1] - C.store.p[1]), q = [C.store.p[0] + u[0] * FIRE.edge, C.store.p[1] + u[1] * FIRE.edge]; if (fires.some((j) => R.dist2(j.p, q) < 1.5)) return;
    this.job('fire', q); this.ev('*', 'fire', { by: b.id, n: fires.length + 1 });
  },
  // he puts his hands to it: he stands by it till it is done, he strikes, or a blow lands on him
  help(p, m) {
    const C = this.contract, j = C && C.jobs.get(str(m.target)), now = this.now();
    if (!j || !C.team.has(p.id)) return this.no(p.id, 'help', 'who');
    if (p.hand && p.hand.id === j.id) return true;
    if (p.st !== 'ok') return this.no(p.id, 'help', 'down');
    if (p.mv !== 'foot') return this.no(p.id, 'help', 'dismount');
    if (C.call && C.call.to === p.id) return this.no(p.id, 'help', 'busy');
    if (R.dist2(p.p, j.p) > HANDS[j.kind].m) return this.no(p.id, 'help', 'far');
    if (j.kind === 'fire' && !p.pot) return this.no(p.id, 'help', 'no_water');
    if (j.kind === 'well' && p.pot) return this.no(p.id, 'help', 'has_water');
    if (now - p.handT < 400) return this.no(p.id, 'help', 'soon');
    p.handT = now; p.hand = { id: j.id, t: 0 };
    return true;
  },
  handsOff(p, spill) { p.hand = null; if (spill && p.pot) { p.pot = false; this.ev(p.id, 'spilled'); } },
  stepHands(dt, now, team) {
    const C = this.contract;
    for (const j of C.jobs.values()) { j.n = 0; if (j.kind === 'wheel') j.p = [C.cart.p[0], C.cart.p[1]]; if (j.till && now > j.till && !j.k) { C.jobs.delete(j.id); this.ev('*', 'taken'); } }
    for (const p of team) {
      const h = p.hand; if (!h) continue; const j = C.jobs.get(h.id);
      if (!j || p.st !== 'ok' || p.away || p.mv !== 'foot' || R.dist2(p.p, j.p) > HANDS[j.kind].m + 0.4) { p.hand = null; continue; }
      j.n++; if (j.kind !== 'well' && j.kind !== 'fire') continue;
      h.t += dt; if (h.t < HANDS[j.kind].one) continue;
      p.hand = null;
      if (j.kind === 'well') { p.pot = true; this.ev('*', 'water', { id: p.id }); }
      else { p.pot = false; C.jobs.delete(j.id); C.store.hp = Math.min(C.store.max, C.store.hp + FIRE.mend); this.count(p.id, 'water'); this.ev('*', 'doused', { by: p.id, n: [...C.jobs.values()].filter((x) => x.kind === 'fire').length }); }
    }
    for (const j of C.jobs.values()) {
      const H = HANDS[j.kind]; if (!H.two) continue;
      if (!j.n) { j.k = Math.max(0, j.k - dt * 0.04); continue; }
      j.k += dt / (j.n > 1 ? H.two : H.one); if (j.k < 1) continue;
      const by = team.filter((p) => p.hand && p.hand.id === j.id); for (const p of by) { p.hand = null; this.count(p.id, 'hands'); }
      C.jobs.delete(j.id); if (j.kind === 'free') C.freed++;
      this.ev('*', j.kind === 'free' ? 'freed' : 'lifted', { by: by.map((p) => p.id), at: j.p });
    }
  },

  // ---------------------------------------------------------------- the chief's call: one against one
  stepCall(dt, now, team) {
    const C = this.contract; let D = C.call;
    if (C.callT && !D) {
      const ch = this.fighters().find((b) => b.kind === 'chief'); if (!ch) { C.callT = 0; return; }
      if (now < C.callT && !team.some((p) => p.st === 'ok' && !p.away && R.dist2(p.p, ch.p) < CALL.near)) return;
      C.callT = 0; D = C.call = { chief: ch.id, to: null, on: false, askT: 0, tried: new Set(), ring: null, out: 0, onT: 0 }; this.callNext(team, now); return;
    }
    if (!D) return;
    const ch = C.bandits.get(D.chief), p = this.players.get(D.to); if (!ch || ch.st !== 'fight') { C.call = null; return; }
    const here = p && !p.away && C.team.has(p.id);
    if (!D.on) { if (!here || p.st !== 'ok' || now - D.askT > CALL.askS * 1000) this.callNext(team, now); return; }
    if (!here) return this.lostCall('left');
    if (p.st !== 'ok') return this.lostCall('fell');
    // out of the ring he has run from it (first he has time to step in)
    D.out = now - D.onT > CALL.startS * 1000 && R.dist2(p.p, D.ring.at) > D.ring.r + 0.4 ? D.out + dt : 0;
    if (D.out > CALL.outS) this.lostCall('ring');
  },
  // whom he calls: him who has beaten the most of his men, then the next
  callNext(team, now) {
    const C = this.contract, D = C.call, ch = C.bandits.get(D.chief), beat = (p) => (C.tally.get(p.id) || { beat: 0 }).beat;
    const p = D.tried.size >= CALL.tries ? null : team.filter((x) => x.st === 'ok' && !x.away && !D.tried.has(x.id) && R.dist2(x.p, ch.p) < BANDIT.sight).sort((x, y) => beat(y) - beat(x) || R.dist2(x.p, ch.p) - R.dist2(y.p, ch.p))[0];
    if (!p) { C.call = null; for (const b of this.fighters()) b.readyT = Math.max(b.readyT, now + 1200); this.ev('*', 'call_off'); return; }
    D.to = p.id; D.askT = now; D.tried.add(p.id); this.ev('*', 'call', { id: ch.id, to: p.id, s: CALL.askS });
  },
  answerCall(p, m) {
    const C = this.contract, D = C && C.call, now = this.now();
    if (!D || D.on || D.to !== p.id) return this.no(p.id, 'call', 'gone');
    if (m.yes !== true) { this.callNext([...C.team].map((id) => this.players.get(id)).filter(Boolean), now); return true; }
    if (p.st !== 'ok') return this.no(p.id, 'call', 'down');
    if (p.mv !== 'foot') return this.no(p.id, 'call', 'dismount');
    const ch = C.bandits.get(D.chief), thing = C.cart || C.store; let at = [(ch.p[0] + p.p[0]) / 2, (ch.p[1] + p.p[1]) / 2];
    if (thing) at = outside(at, thing.p, CALL.r + CALL.clear);           // clear of the carts and the store
    D.on = true; D.onT = now; D.ring = { at: at.map(r2), r: CALL.r }; D.out = 0; this.handsOff(p, true);
    ch.hp = ch.max = CALL.hp; ch.hard = 1; ch.act = ''; ch.readyT = now + 2500; ch.foe = p.id; p.hp = Math.max(p.hp, CALL.least);
    this.ev('*', 'call_on', { id: ch.id, to: p.id, ring: D.ring });
    return true;
  },
  // he gave his word: beaten in fair fight, all his men throw down their arms, also those who still wait in the trees
  wonCall(p, ch) {
    const C = this.contract; C.call = null; C.word = p.id; C.more = null; this.count(p.id, 'duel'); p.kirti += 2;
    let n = 0; for (const b of this.fighters()) if (b !== ch) { this.kneel(b); n++; }
    this.ev('*', 'call_won', { id: p.id, yielded: n });
  },
  lostCall(why) {
    const C = this.contract, D = C.call, now = this.now(); C.call = null;
    for (const b of this.fighters()) b.readyT = Math.max(b.readyT, now + 1500);
    this.ev('*', 'call_lost', { id: D.to, why });
  },
  // a bandit while his chief speaks or fights: he steps back from the players, and stands about the ring, his face to it
  standBack(b, D, dt, now, team) {
    b.act = ''; b.foe = null; b.turn = false; const v = BANDITS[b.kind].walk * dt, ch = this.contract.bandits.get(D.chief); let q = [...b.p], look = ch.p;
    if (D.on) { const d = R.dist2(b.p, D.ring.at), want = D.ring.r + 1.6, u = unit(b.p[0] - D.ring.at[0], b.p[1] - D.ring.at[1]); if (Math.abs(d - want) > 0.3) { const s = Math.sign(want - d) * Math.min(v * 1.4, Math.abs(want - d)); q = [q[0] + u[0] * s, q[1] + u[1] * s]; } look = D.ring.at; }
    else if (b !== ch) { let near = null, nd = CALL.backM; for (const p of team) { const d = R.dist2(p.p, b.p); if (p.st === 'ok' && d < nd) { nd = d; near = p; } } if (near) { const u = unit(b.p[0] - near.p[0], b.p[1] - near.p[1]); q = [q[0] + u[0] * v, q[1] + u[1] * v]; look = near.p; } }
    else look = (this.players.get(D.to) || ch).p;
    for (const o of this.fighters()) if (o !== b && R.dist2(q, o.p) < 1.1) { const w = R.dist2(q, o.p) > 0.01 ? unit(q[0] - o.p[0], q[1] - o.p[1]) : [b.side, 0]; q = [q[0] + w[0] * v * 0.7, q[1] + w[1] * v * 0.7]; }
    b.p = [r2(q[0]), r2(q[1]), this.groundBy(b.p, b.p[2])]; if (look !== b.p) { const u = unit(look[0] - b.p[0], look[1] - b.p[1]); b.yaw = r3(Math.atan2(u[0], -u[1])); }
  },
  // the jobs and the call, ten times a second with the rest: one who comes late or back sees them as they are
  workSnap() {
    const C = this.contract, D = C.call;
    return { jb: [...C.jobs.values()].map((j) => [j.id, j.kind, j.p[0], j.p[1], Math.round(j.k * 100), j.n, j.till ? Math.max(0, Math.ceil((j.till - this.now()) / 1000)) : 0]),
      du: D ? [D.chief, D.to, D.on ? 1 : 0, ...(D.ring ? [...D.ring.at, D.ring.r] : [0, 0, 0]), D.on ? 0 : Math.max(0, Math.ceil(CALL.askS - (this.now() - D.askT) / 1000))] : null };
  },

  rollCart(c, s) {
    const r = this.V.escort.route;
    while (s > 0 && c.seg < r.length - 1) {
      const to = r[c.seg + 1], d = R.dist2(c.p, to);
      if (d <= s) { c.p = [to[0], to[1], 0]; c.seg++; s -= d; c.moved += d; }
      else { const u = unit(to[0] - c.p[0], to[1] - c.p[1]); c.p = [c.p[0] + u[0] * s, c.p[1] + u[1] * s, 0]; c.moved += s; s = 0; }
    }
    if (c.seg >= r.length - 1) c.done = true;
  },
  // the store, or the point of the cart nearest to him: it is long, from its tail to the heads of the bullocks
  thingAt(p) {
    const { cart: c, store } = this.contract; if (!c) return store.p; const a = this.cartAhead(c, -1), b = this.cartAhead(c, 2.8), k = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / 14.44));
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  },
  cartAhead(c, m) {
    const r = this.V.escort.route, to = r[Math.min(r.length - 1, c.seg + 1)], u = unit(to[0] - c.p[0], to[1] - c.p[1]);
    return [c.p[0] + u[0] * m, c.p[1] + u[1] * m];
  },
};
