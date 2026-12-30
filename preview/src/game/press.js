// People who press, run and follow, asked for with plain params of an objective (the C# runtime needs none of it):
//   press     (defend) townsfolk push towards what he guards: { "who": "npc_a_townsman", "n": 4, "limit": 4, "lost_flag": "x" }.
//             He stands in their way or walks into them, and they give way; nobody is struck.  `limit` who get
//             through set the flag (the stage's fail).  count_in: each who gets through counts there (a medal, a fail).  own: true: `who` are people of the mission who are there already (one man who
//             tries again from another side).  at: whom they go for (else what he guards).  from_m: how far off they begin (13).
//             from: a place, they come from its side only (the door of a hall: nobody comes out of the hall).  Nobody sets out before he is there.
//             on_the_way: whom he leads is stopped: they stand along the way that is left to the goal's place, step out as he comes by,
//             and stand again when he is past; who was turned back or came through twice has had enough (speed: how fast, 1.25 m/s else).
//             words: what the player is told ('gate', 'lamps', 'nets', else 'press'); on a horse or a car he is told to get down.
//   stampede  a crowd runs over the way: { "who": "npc_a_townsman", "n": 4 }.  Whoever is run into is hurt and thrown back.
//   shadow    somebody walks after him: { "who": "kanaka", "gap_m": 15, "lose_m": 34, "seen_flag": "x" }.  More than
//             lose_m away for three seconds and he has lost him; at the end of the way with him behind sets the flag.
// Each person is one of the page's ordinary people (3 on a phone and always 3 who press, n else); nothing is made when no param asks.
import * as THREE from 'three';
import { RQ } from '../render/quality.js';
import { audio } from '../audio/audio.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (v) => V(v.x, 0, v.z), P = (d, k) => (d && d.params ? d.params[k] : undefined);
const WORDS = {
  press: { en: 'They push forward! Stand in their way.', hi: 'लोग आगे धकेल रहे हैं! बीच में खड़े हो जाओ।' }, gate: { en: 'He tries for the gate. Step into his way!', hi: 'वह द्वार की ओर जा रहा है। उसका रास्ता रोको!' },
  lamps: { en: 'The guard comes with his lamp. Step into his way!', hi: 'पहरेदार दीया लेकर आ रहा है। उसका रास्ता रोको!' }, nets: { en: 'Hunters with nets! Stand in their way.', hi: 'जाल लिए शिकारी! बीच में खड़े हो जाओ।' },
  blame: { en: 'Angry men! Stand between them and him.', hi: 'गुस्साए लोग! उनके और उसके बीच खड़े हो जाओ।' }, ask: { en: 'They want to stop him! Stand in their way.', hi: 'वे उसे रोकना चाहते हैं! बीच में खड़े हो जाओ।' },
  down: { en: 'Get down and stand in their way.', hi: 'नीचे उतरो और उनका रास्ता रोको।' },
  through: { en: 'One got through!', hi: 'एक निकल गया!' },
  beasts: { en: 'Deer flee the fire! Keep out of their way.', hi: 'हिरन आग से भाग रहे हैं! रास्ता छोड़ो।' }, run: { en: 'The crowd runs! Keep out of its way.', hi: 'भीड़ भाग रही है! उससे बचो।' }, behind: { en: 'He walks behind you. Run, lose him!', hi: 'वह पीछे है। भागो, उसे छकाओ!' }, lost: { en: 'You lost him. Go on.', hi: 'वह छूट गया। आगे बढ़ो।' }, still: { en: 'He is still behind you!', hi: 'वह अब भी पीछे है!' },
};
export class Press {
  constructor(sys) {
    this.sys = sys; this.g = sys.g; this.on = null; this.sh = null; this.log = []; const b = this.g.bus;
    b.on('ObjectiveStarted', (e) => this.begin(e.def)); for (const k of ['ObjectiveEnded', 'ObjectiveCompleted']) b.on(k, (e) => this.end(e.objectiveId)); for (const k of ['MissionEnded', 'MissionRetry']) b.on(k, () => this.end(null));
  }
  say(k, s = 2.2) { const w = WORDS[k]; this.g.hud.toast(w[this.g.hud.lang] || w.en, s); audio.ui('objective'); }
  spawn(d, c, i, at) {
    const g = this.g, id = g.spawnNpc({ npcId: c.who, model: c.model || 'townsman', localId: `${d.id}_p${i}`, entityId: `${d.id}_p${i}_${Math.round(g.simT || performance.now())}` }), x = g.npcs.get(id); if (!x) return null;
    this.sys.moveThing(x, g.onGround(g.free(at, 4, 0.6))); x.extraFor = d.id; return x;
  }
  begin(d) {
    const p = P(d, 'press'), s = P(d, 'stampede'), f = P(d, 'shadow'); if (!d) return;
    if (p && p.who) { this.on = { d, c: p, kind: 'press', list: [], got: 0, t: 0 }; if (p.on_the_way) return; this.fill(); this.near(this.g.heroF0()); }
    if (s && s.who) { this.on = { d, c: s, kind: 'run', list: [], t: 0 }; this.fill(); this.say(WORDS[s.words] ? s.words : 'run', 3); }
    if (f && f.who) { const n = this.sys.entities(f.who)[0]; if (n && !this.sys.isProp(n)) { const S = this.g.state, h = this.g.heroF0(); n.path = null; this.sys.moveThing(n, this.g.onGround(this.g.free(h.clone().add(V(-Math.sin(S.yaw), 0, -Math.cos(S.yaw)).multiplyScalar(f.gap_m || 15)), 4, 0.6))); this.sh = { d, c: f, n, away: 0, lost: false }; n.ai = (x, hero, dt) => this.follow(x, hero, dt); this.say('behind', 3); } }
  }
  end(id) {
    if (this.on && (id === null || this.on.d.id === id)) { this.log.push(`${this.on.d.id}: ${this.on.list.length} came, turned back ${this.on.turned || 0} times, through ${this.on.got || 0} times${this.on.c.on_the_way ? this.on.list.map((x) => `, one ${Math.round(x.pr.near ?? -1)} m off at the nearest`).join('') : ''}`); if (this.on.c.own) for (const x of this.on.list) { x.ai = null; x.speed = 0; x.faceTarget = null; } this.on = null; }
    if (this.sh && (id === null || this.sh.d.id === id)) { const S = this.sh; S.n.ai = null; S.n.speed = 0; if (id !== null && !S.lost && S.c.seen_flag && this.sys.ctx) { this.sys.ctx.setFlag(S.c.seen_flag, true); this.say('still'); } this.sh = null; }
  }
  follow(n, hero, dt) {
    const S = this.sh; if (!S || S.n !== n) { n.ai = null; return false; } const d = flat(n.pos).distanceTo(flat(hero));
    if (S.lost) { n.speed = 0; return true; } S.away = d > (S.c.lose_m || 34) ? S.away + dt : 0; if (S.away > 3) { S.lost = true; this.say('lost'); return true; }
    if (d > (S.c.gap_m || 15)) this.sys.step(n, hero, dt, S.c.speed || 2.9, S.c.gap_m || 15); else { n.speed = 0; n.faceTarget = hero.clone(); } return true;
  }
  // is he at the place they press at?  then they set out, and he is told
  near(hero) { const O = this.on; if (O.told) return true; const at = this.guarded(); if (!at || flat(at).distanceTo(flat(hero)) > 40) return false; O.told = true; this.say(this.seated() ? 'down' : WORDS[O.c.words] ? O.c.words : 'press', 3); return true; }
  // (the way on foot, not the straight line where no wall is seen: round the palace of Hastinapura they stood behind its wall, 42 m from him)
  // on_the_way: their places, once his road is cut and he stands with the man he leads: at three parts of the way that is left, a few metres beside it
  line() {
    const O = this.on, S = this.sys; if (!O || O.kind !== 'press' || !O.c.on_the_way || O.list.length || this.g.cine || S.dark || S.cutsNow.length) return; const at = this.guarded(), km = O.d.location && S.ctx.resolveLocation(O.d.location), hero = this.g.heroF0();
    if (!at || !km || flat(at).distanceTo(flat(hero)) > 15 || (S.ctx.runner && S.ctx.runner.tracker.active.some((o) => o.def.id === O.d.id && o.state !== 'active'))) return; const goal = this.g.kmToF0(km), n = Math.min(O.c.n || 3, 3), own = O.c.own ? S.entities(O.c.who).filter((x) => !S.isProp(x) && !x.down) : null;
    const a0 = S.ways.km(at), road = ((S.ways.whole && S.ways.whole(a0, km, false)) || S.ways.course(a0, [km])).map((r) => this.g.kmToF0(r.km || r)), pts = [flat(at), ...road.map(flat)]; let L = 0; for (let i = 1; i < pts.length; i++) L += pts[i].distanceTo(pts[i - 1]); if (!(L > 12)) L = flat(at).distanceTo(flat(goal)); const spot = (m) => { for (let i = 1; i < pts.length; i++) { const l = pts[i].distanceTo(pts[i - 1]); if (m <= l || i === pts.length - 1) { const w = pts[i].clone().sub(pts[i - 1]).normalize(); return { p: pts[i - 1].clone().addScaledVector(w, Math.min(m, l)), w }; } m -= l; } return { p: pts[0], w: V(1, 0, 0) }; };
    for (let i = 0; i < (own ? Math.min(n, own.length) : n); i++) { const q = spot(L * (0.25 + 0.25 * i)), s = i % 2 ? -1 : 1, p = q.p.clone().add(V(q.w.z, 0, -q.w.x).multiplyScalar(s * (O.c.beside_m || 7))); p.y = at.y; const x = own ? own[i] : this.spawn(O.d, O.c, i, p); if (!x) continue; if (own) { x.path = null; S.moveThing(x, this.g.onGround(this.g.free(p, 4, 0.6))); } x.pr = { a: 0, wait: 0, back: 0 }; x.ai = (y, h, dt) => this.move(y, h, dt); O.list.push(x); }
  }
  update() { this.line(); }
  // on a horse or a car he cannot stand in anybody's way
  seated() { const c = this.g.c, m = c && c.heroControls && c.heroControls.mount; return !!(m && (m.driving || m.riding)); }
  guarded() { const O = this.on, L = O.c.at && /^loc_/.test(O.c.at) && this.sys.ctx.resolveLocation(O.c.at); if (L) return this.g.kmToF0(L); const x = O.c.at ? this.sys.entities(O.c.at)[0] : O.d.target && this.sys.entities(O.d.target)[0]; const km = !x && O.d.location && this.sys.ctx.resolveLocation(O.d.location); return x ? x.pos : km ? this.g.kmToF0(km) : null; }
  fill() {
    const O = this.on, g = this.g, n = Math.min(O.c.n || 4, RQ.phone || O.kind === 'press' ? 3 : 6);         // (those who press: three on every machine, one every 3 s)
    const hero = g.heroF0(), at = O.kind === 'press' ? this.guarded() : hero; if (!at) return;
    const own = O.c.own ? this.sys.entities(O.c.who).filter((x) => !this.sys.isProp(x) && !x.down) : null;
    const F = O.c.from && this.sys.ctx.resolveLocation(O.c.from), side = F ? flat(this.g.kmToF0(F)).sub(flat(at)) : null;
    for (let i = O.list.length; i < Math.min(n, own ? own.length : n); i++) { const a = O.kind !== 'press' ? 0 : side ? Math.atan2(side.x, side.z) + (i - (n - 1) / 2) * 0.55 : i * 6.283 / n + 0.4; const R = O.c.from_m || 13, p = O.kind === 'press' ? at.clone().add(V(Math.sin(a) * R, 0, Math.cos(a) * R)) : hero.clone(), x = own ? own[i] : this.spawn(O.d, O.c, i, p); if (!x) return; if (own) { x.path = null; this.sys.moveThing(x, g.onGround(g.free(p, 4, 0.6))); } x.pr = { a, wait: 1 + i * 2.2, back: 0 }; x.ai = (y, h, dt) => this.move(y, h, dt); O.list.push(x); if (O.kind === 'run') this.lane(x, hero, 8 + i * 5); }
  }
  // a runner starts ahead of the hero, to one side, and runs across his way
  lane(x, hero, ahead) {
    const O = this.on, g = this.g, km = O.d.location && this.sys.ctx.resolveLocation(O.d.location), to = km ? flat(g.kmToF0(km)).sub(flat(hero)) : V(Math.sin(g.state.yaw), 0, Math.cos(g.state.yaw)); if (to.lengthSq() < 0.25) to.set(Math.sin(g.state.yaw), 0, Math.cos(g.state.yaw)); to.normalize(); const side = V(to.z, 0, -to.x).multiplyScalar(Math.random() < 0.5 ? 1 : -1);
    const from = hero.clone().addScaledVector(to, ahead).addScaledVector(side, 11 + Math.random() * 5); x.path = null; this.sys.moveThing(x, g.onGround(from)); x.pr.dir = side.clone().multiplyScalar(-1).addScaledVector(to, -0.35).normalize(); x.pr.left = 26; x.pr.hit = false;
  }
  // (while a scene of the story runs nobody presses on, nobody is counted, nobody runs into him: he cannot answer it)
  move(x, hero, dt) {
    const O = this.on, g = this.g; if (!O || g.cine) { x.speed = 0; return true; } const q = x.pr, d = flat(x.pos).distanceTo(flat(hero));
    if (O.kind === 'run') {
      if (!x.loaded || q.left <= 0 || d > 45) { this.lane(x, hero, 7 + Math.random() * 14); return true; }
      const sp = 4.6; q.left -= sp * dt; this.sys.step(x, x.pos.clone().addScaledVector(q.dir, 4), dt, sp, 0);
      if (d < 0.95 && !q.hit) { q.hit = true; this.sys.hurtHero(9); g.state.pos.addScaledVector(q.dir, 1.1); audio.ui('back'); } return true;
    }
    const at = this.guarded(); if (!at) return false;
    if (O.c.on_the_way) { const D = flat(x.pos).distanceTo(flat(at)); q.near = Math.min(q.near ?? 1e9, D); if (q.back <= 0 && ((q.n || 0) >= 2 || D > (q.on ? 24 : 18))) { q.on = false; x.speed = 0; x.faceTarget = at.clone(); return true; } if (!q.on && q.back <= 0) { q.on = true; if (!O.told) { O.told = true; this.say(WORDS[O.c.words] ? O.c.words : 'press', 3); } } }
    else if (!this.near(hero)) { x.speed = 0; x.faceTarget = at.clone(); return true; } if (q.wait > 0) { q.wait -= dt; x.speed = 0; x.faceTarget = at.clone(); return true; }
    // (one man alone goes round to another side before he tries again)
    if (q.back > 0 && O.c.own) { if (q.back > 8) { q.a += O.got % 2 ? -1.9 : 1.9; q.back = 8; } q.back -= dt; x.faceTarget = null; const to = at.clone().add(V(Math.sin(q.a) * 10, 0, Math.cos(q.a) * 10)); this.sys.step(x, to, dt, 2, 0); if (flat(x.pos).distanceTo(flat(to)) < 1 || q.back <= 0) { q.back = 0; q.wait = 0.8 + Math.random() * 2; } return true; }
    if (q.back > 0) { q.back -= dt; x.faceTarget = null; const away = flat(x.pos).sub(flat(at)).normalize(); this.sys.step(x, x.pos.clone().addScaledVector(away, 5), dt, 2.2, 0); if (q.back <= 0) q.wait = 0.8 + Math.random() * 2; return true; }
    if (d < 1.55) { q.n = (q.n || 0) + 1; q.back = O.c.own ? 9 : 2.6; O.turned = (O.turned || 0) + 1; audio.ui('tick'); return true; }                       // the hero stands in his way
    this.sys.step(x, at, dt, O.c.speed || 1.25, 0);
    if (flat(x.pos).distanceTo(flat(at)) < 1.7) { O.got++; q.n = (q.n || 0) + 1; if (O.c.count_in) this.sys.ctx.addCounter(O.c.count_in, 1); q.back = O.c.own ? 9 : 4; this.say(this.seated() ? 'down' : 'through', this.seated() ? 2.6 : 1.4); if (O.got >= (O.c.limit || 4) && O.c.lost_flag) this.sys.ctx.setFlag(O.c.lost_flag, true); } return true;
  }
  // for the autopilot: where a player would go now, or null
  goal(hero) {
    if (this.on && this.on.kind === 'press') { const O2 = this.on, at = this.guarded(); if (!at) return null; const post = Number(P(this.on.d, 'stay_in_radius_m') || P(this.on.d, 'left_m')) || 0; const best = this.on.list.filter((x) => !x.gone && (!O2.c.on_the_way || x.pr.on) && x.pr.wait <= 0.5 && x.pr.back <= 0 && !(post && flat(x.pos).distanceTo(flat(at)) > post - 1.5)).sort((a, b) => flat(a.pos).distanceTo(flat(at)) - flat(b.pos).distanceTo(flat(at)))[0]; const p = best && best.pos.clone(); if (p) p.key = best.id; else if (post && flat(hero).distanceTo(flat(at)) > post - 2) { const m = at.clone(); m.key = 'post'; return m; } return p || null; }          // (he keeps the door from inside: not one step after them out of his post)
    return null;
  }
}
