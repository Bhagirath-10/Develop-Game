// A crime needs a witness (doc 18 CE4, GTA VI): the watch does not know all.  Part of heat.js.
//   - Who saw it: a watchman near by knows at once (as before).  A guard or a soldier who sees it blows the conch: an
//     instant alarm.  A townsman who sees it runs to the nearest watch post (a town gate near by, else the watch's
//     beat a short run away from the hero), crying out, with a mark over his head and on the radar, and the post on
//     the radar too.  The watch comes only when he gets there.  Nobody saw it: no heat (the Dharma the deed costs is
//     the deed's own, melee.js / acts.js).
//   - The hero can stop him: catch him (run up to him) and pay him to forget, scare him off, or let him go on.  A blow
//     on him stops him too (a crime of its own that others may see).
//   - He gets there: the level rises for the worst deed he saw, the watch is told the hero's look at the time of the
//     deed; if the hero is still near the place they come for him, else they search the place (a hot place till dawn,
//     heat_eyes.js).
//   - Paying the fine, a bribe, the cells, being seized or a new mission forgive what he would tell: he goes home.
// The walker's people run through townlife.js (game.town: its paths, mode 'report'); a mission person who is not on a
// task of his own runs through his n.ai (systems.npcTask).  Cheap: nothing runs while nobody is on the way.
import * as THREE from 'three';
import { ww, WIT_WORDS } from './witness_words.js';
import { actorsNear } from './actors.js';
import { registerBlipKind } from '../../ui/radar_kinds.js';
import { NAMES } from '../text.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const fd = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const WIT = {
  run: 4.3,                                // m/s, a townsman running for the watch
  catchM: 2.2, freeM: 4,                   // caught within 2.2 m; he runs on once the hero is 4 m off
  post: [[36, 48], [26, 34], [16, 22]],    // the watch's beat: this far from the witness, away from the hero
  gateM: [14, 70],                         // a town gate this far off is the post
  near: 40,                                // the hero this close to the place when he tells: they come for him
  max: 2, merge: 30,                       // at most 2 on the way; a deed within 30 m of one already running goes to him
  cryS: 3.2, price: { strike_person: 0.3, theft: 0.5, trespass: 0.2, horse_theft: 1, down_person: 1, kill_person: 2 },
};
const GUARD = /guard|soldier|sentry|watch|retainer|sainik|rakshak|prahari/i;
// the worse deed (the one that brings the higher level) goes into the report
const RANK = { trespass: 1, theft: 2, strike_person: 3, horse_theft: 4, down_person: 5, kill_person: 6 };

registerBlipKind('witness', { shape: 'circle', color: '#f39c1f', letter: '!', size: 10, edge: true, pulse: true, label: { en: WIT_WORDS.en.blip, hi: WIT_WORDS.hi.blip } });
registerBlipKind('watchpost', { shape: 'disc', color: '#a8321f', glyph: 'roof', size: 10, edge: false, label: { en: WIT_WORDS.en.post, hi: WIT_WORDS.hi.post } });
if (!NAMES.npc_x_witness) NAMES.npc_x_witness = { en: WIT_WORDS.en.blip, hi: WIT_WORDS.hi.blip };

// the mark over a running witness: a saffron disc with "!", the same size on screen near or far, seen through people
let markTex = null;
function makeMark() {
  if (!markTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.fillStyle = '#1b140d'; x.beginPath(); x.arc(32, 32, 30, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#f39c1f'; x.beginPath(); x.arc(32, 32, 25, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#1b140d'; x.font = 'bold 42px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('!', 32, 35);
    markTex = new THREE.CanvasTexture(c); markTex.colorSpace = THREE.SRGBColorSpace;
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: markTex, depthTest: false, depthWrite: false, transparent: true, sizeAttenuation: false, fog: false }));
  s.scale.set(0.045, 0.045, 1); s.renderOrder = 12; s.name = 'witness_mark';
  return s;
}

export class Witnesses {
  constructor(heat, K) {
    this.H = heat; this.g = heat.g; this.K = K;
    this.list = []; this.parley = null; this.serial = 0; this.t = 0; this.blipT = 0; this.unseenT = -1e9; this.log = []; this.said = [];
    this.counts = { ran: 0, told: 0, conch: 0, caught: 0, paid: 0, scared: 0, stopped: 0, unseen: 0 };
    const g = this.g; const key = g.key.bind(g);
    g.key = (e) => {
      if (this.parley && !e.repeat && /^Digit[1-9]$/.test(e.code)) { const o = this.parley.opts[Number(e.code.slice(5)) - 1]; if (o) this.pick(o.id); return true; }
      if (this.parley && e.code === 'KeyE') return true;           // (not the talk menu over the box)
      return key(e);
    };
  }
  lang() { return this.H.lang(); }
  toast(text) { this.g.hud.toast(text, 2.5); this.said.push(text); if (this.said.length > 8) this.said.shift(); }
  hint(text, secs, key) { const hud = this.g.hud; if (key && hud.hintOnce && !hud.hintOnce(key)) return; hud.showHint(text, secs); this.said.push(text); if (this.said.length > 8) this.said.shift(); }
  running() { for (const r of this.list) if (r.state === 'run' || r.state === 'caught') return true; return false; }
  w(k, n) { return ww(this.lang(), k, n); }
  town() { return this.g.town || null; }
  active() { return this.list.filter((r) => r.state === 'run' || r.state === 'caught'); }
  isGuard(a) { const r = a.ref || {}; return GUARD.test(a.kind === 'mission' ? `${r.npcId || ''} ${r.localId || ''} ${r.model || ''}` : (r.c && r.c.id) || ''); }

  // ---------------------------------------------------------------- who saw it (heat.onCrime)
  // { type: 'watch' } a watchman near by, { type: 'guard', a } a guard with a clear line to it, { type: 'person', list }
  // the townsmen with a clear line to it (the nearest first), or null: nobody
  find(pos, victimId) {
    const H = this.H, g = this.g, K = this.K;
    const k = Math.min(2, (g.echoes && g.echoes.suspicion()) || 1);          // a Crooked hero is watched (echoes.js)
    for (const n of H.list) if (H.standing(n) && fd(g.sceneOf(n.pos), pos) < K.seeM * k) return { type: 'watch', n };
    const h = H.hero(); if (!h) return null;
    const at = _c.copy(pos); at.y += 1.2;
    const near = actorsNear(h, pos, K.witnessM * k).map((a) => ({ a, d: fd(a.pos(_a), pos) })).sort((x, y) => x.d - y.d);
    const people = []; let tries = 0;
    for (const { a } of near) {
      if (a.id === victimId || a.down || (a.kind === 'mission' && a.ref.watch) || (a.kind === 'walker' && a.ref.away)) continue;
      if (++tries > 8) break;
      if (!g.lineOfSight(a.head(_a), at)) continue;
      if (this.isGuard(a)) return { type: 'guard', a };
      people.push(a);
    }
    return people.length ? { type: 'person', list: people } : null;
  }

  // a crime with no watchman about: who saw it decides.  true: the watch knows now (heat raises the level); 'later': a
  // witness is on his way; false: nobody saw it
  onCrime(kind, pos, victimId) {
    this.struck(victimId);
    const w = this.find(pos, victimId);
    if (!w) { this.unseen(); return false; }
    if (w.type === 'watch') return true;
    if (w.type === 'guard') { this.conch(w.a); return true; }
    // the nearest who can run goes (one on a horse, a cart, a part of his own cannot); none: they cry out, the watch hears
    for (const a of w.list.slice(0, 3)) if (this.start(a, kind, pos)) return 'later';
    return true;
  }
  unseen() {
    this.counts.unseen++;
    if (this.t - this.unseenT > 25) { this.unseenT = this.t; this.hint(this.w('unseen'), 2); }
  }
  conch(a) {
    const g = this.g; this.counts.conch++; this.log.push('conch');
    g.bus.emit('Conch', { pos: a.pos(V()) });
    const h = this.H.hero(); if (h && h.social) h.social.say(a, this.H.w('shout_halt'));
    this.toast(this.w('conch'));
  }

  // ---------------------------------------------------------------- a witness runs for the watch
  start(a, kind, pos) {
    const g = this.g;
    if (!(kind in RANK)) return false;
    const crime = V(pos.x, pos.y, pos.z).sub(g.root.position);
    // one already on his way: the worse deed goes into his report (and the third and more go to the nearest one)
    const act = this.active();
    let same = act.find((r) => r.a === a || fd(r.crime, crime) < WIT.merge);
    if (!same && act.length >= WIT.max) same = act.sort((x, y) => fd(x.crime, crime) - fd(y.crime, crime))[0];
    if (same) { if ((RANK[kind] || 0) > (RANK[same.kind] || 0)) same.kind = kind; same.crime.copy(crime); return true; }
    const r = { id: ++this.serial, a, kind, crime, look: this.H.eyes.look(), t: 0, state: 'run', post: null, cryT: 0, toastAt: 0.9, freeAt: 1.2, stuckT: 0, lastP: V(), replans: 0, eta: 20 };
    if (!this.plan(r)) { this.log.push('no way'); return false; }
    this.list.push(r); this.counts.ran++;
    r.lastP.copy(a.pos(_a)); r.eta = fd(r.lastP, g.sceneOf(r.post)) / WIT.run;
    r.mark = makeMark(); r.mark.position.set(0, (a.height || 1.75) + 0.45, 0); a.obj.add(r.mark);
    this.log.push(`runs ${a.name()} ${Math.round(fd(r.lastP, g.sceneOf(r.post)))} m`);
    this.hint(this.w('hint'), 4, 'witness_catch');
    this.cry(r);
    this.drawBlips(true);
    return true;
  }
  // where he runs, and the way (scene): a town gate near by, else the watch's beat away from the hero
  choosePost(from, T) {
    const g = this.g; const hero = g.state.pos; const tries = [];
    for (const e of g.world.tiles.values()) for (const b of (e.place && e.place.buildings) || []) {
      if (b.kind !== 'gate' || !b.pos) continue;
      const q = V(e.group.position.x + b.pos[0], from.y, e.group.position.z - b.pos[1]); const d = fd(q, from);
      if (d >= WIT.gateM[0] && d <= WIT.gateM[1]) tries.push(q);
    }
    tries.sort((x, y) => fd(x, from) - fd(y, from));
    const dh = fd(from, hero); const a0 = dh > 0.3 ? Math.atan2(from.x - hero.x, from.z - hero.z) : Math.random() * Math.PI * 2;
    for (const [r0, r1] of WIT.post) for (const da of [0, 0.6, -0.6, 1.2, -1.2]) {
      const r = r0 + Math.random() * (r1 - r0);
      tries.push(V(from.x + Math.sin(a0 + da) * r, from.y, from.z + Math.cos(a0 + da) * r));
    }
    for (const q of tries) {
      if (T) { if (!T.standOk(q)) continue; const path = T.route(from, q); if (path) return { q, path }; continue; }
      // a mission person: open ground and a clear line (no path finding)
      const gy = g.world.heightAt(q, false); if (gy === null) continue; q.y = gy;
      if (g.lineOfSight(_a.copy(from).setY(from.y + 1), _b.copy(q).setY(q.y + 1))) return { q, path: null };
    }
    return null;
  }
  plan(r) {
    const g = this.g, a = r.a, from = a.pos(V());
    if (a.kind === 'walker') {
      const T = this.town(); const n = a.ref; const s = n.tl; if (!T || !s || n.busy) return false;
      const post = this.choosePost(from, T); if (!post) return false;
      // what he did, left: his place, the group he joined, the fear (the crowd skips a man in mode 'report')
      if (s.spot && s.spot.taken === n) s.spot.taken = null;
      if (s.joinGroup) { const i = s.joinGroup.members.indexOf(n); if (i >= 0) s.joinGroup.members.splice(i, 1); s.joinGroup = null; }
      T.leaveGroup(n); T.uncower(n); s.danger = null;
      T.setWalk(n, post.path, WIT.run * (0.95 + Math.random() * 0.1), 'report'); s.mode = 'report';
      r.post = post.q.clone().sub(g.root.position);
      return true;
    }
    // a mission person runs only when he is a plain townsman (not one of the story's people, not an owner with his horse
    // or cart, rides.js) with nothing of his own to do (no fight, no walk, no part in a scene)
    const n = a.ref;
    if (!/^npc_[ox]_/.test(n.npcId || '') || n.rides || n.watch) return false;
    if (n.task && !/^(idle|stand|wait)/.test(n.task)) return false;
    if (n.ai || g.sys.isFoe(n)) return false;
    const post = this.choosePost(from, null); if (!post) return false;
    r.post = post.q.clone().sub(g.root.position);
    r.home = n.pos.clone(); r.prevAi = n.ai || null;
    n.ai = (m, hero, dt) => this.drive(r, m, hero, dt);
    return true;
  }
  // a mission person's mind while he is a witness (systems.npcTask calls n.ai first)
  drive(r, n, hero, dt) {
    const g = this.g;
    if (r.state === 'run') { g.sys.step(n, r.post, dt, WIT.run, 0); n.faceTarget = null; return true; }
    if (r.state === 'caught') { if (!n.faceTarget) n.faceTarget = V(); n.faceTarget.copy(hero); return true; }
    // after: back to his place at a walk, then his own mind again
    if (fd(n.pos, r.home) > 1) { g.sys.step(n, r.home, dt, 1.4, 0); n.faceTarget = null; return true; }
    n.ai = r.prevAi; return true;
  }
  cry(r) {
    const g = this.g, hud = g.hud; const text = this.w('shout'); r.cryT = r.t;
    const h = this.H.hero(); if (h && h.social) h.social.say(r.a, text);
    this.lastLine = text;
    if (hud.render && hud.render.sub && hud.render.sub.speaker !== 'npc_x_witness') return;        // a mission's line is on
    hud.showSubtitle('npc_x_witness', text, 2.4); this.subUntil = this.t + 2.4;
  }

  // ---------------------------------------------------------------- every step (heat.update)
  update(dt) {
    this.t += dt;
    if (this.subUntil && this.t > this.subUntil) { this.subUntil = 0; const r = this.g.hud.render && this.g.hud.render.sub; if (r && r.speaker === 'npc_x_witness') this.g.hud.showSubtitle(null, null); }
    if (!this.list.length) return;
    const g = this.g, hero = g.state.pos;
    if (this.parley) this.updateParley();
    for (let i = this.list.length - 1; i >= 0; i--) {
      const r = this.list[i]; r.t += dt;
      const a = r.a;
      if (r.state === 'home') {
        if (a.kind !== 'mission' || a.gone || a.ref.ai !== r.ai0 || r.t > 40) { if (a.kind === 'mission' && a.ref.ai === r.ai0) a.ref.ai = r.prevAi; this.list.splice(i, 1); }
        continue;
      }
      if (a.gone || a.down) { this.end(r, 'forced'); continue; }
      const p = a.pos(_a);
      if (r.toastAt && r.t >= r.toastAt) { r.toastAt = 0; this.toast(this.w('runs')); }
      if (r.state === 'caught') { this.face(r, hero); continue; }
      // on the way: a cry now and then; caught when the hero is at hand (after a short start, or once he was off him)
      if (r.t - r.cryT > WIT.cryS) this.cry(r);
      const dh = fd(p, hero);
      if (r.freeAt > r.t && dh > WIT.freeM) r.freeAt = r.t;
      const free = r.t >= r.freeAt;
      const talking = a.kind === 'walker' && this.town() && this.town().talking(a.ref);
      if (free && (dh < WIT.catchM || talking) && !this.parley && !this.H.parley && !g.inputLocked()) { this.caught(r); continue; }
      const post = g.sceneOf(r.post); const left = fd(p, post);
      const s = a.kind === 'walker' ? a.ref.tl : null;
      if (left < 2 || (s && !s.walking && left < 4)) { this.arrive(r); continue; }
      if (s && s.mode !== 'report') { this.end(r, 'stopped'); continue; }           // the street took him (should not happen)
      // stuck: no way on for 3 s -> a new way from here; again and again (or far too long) -> late()
      r.stuckT += dt;
      if (r.stuckT > 3) {
        const moved = fd(p, r.lastP); r.lastP.copy(p); r.stuckT = 0;
        if (moved < 1 || (s && !s.walking)) {
          r.replans++;
          if (r.replans > 3 || !this.replan(r, p, post)) { this.late(r, left); continue; }
        }
      }
      if (r.t > r.eta * 3 + 10) { this.late(r, left); continue; }          // (far too long: he turns in a yard and finds no way out)
    }
    if ((this.blipT -= dt) <= 0) this.drawBlips();
  }
  // he finds no way: near the watch they hear him, else he gives up (doc 21 F6)
  late(r, left) { if (left < 15) this.arrive(r); else { this.log.push('gave up'); this.end(r, 'stuck'); } }
  replan(r, p, post) {
    if (r.a.kind !== 'walker') return true;            // (sys.step goes straight on when stuck)
    const T = this.town(); const s = r.a.ref.tl; if (!T || !s) return false;
    const path = T.route(p, post) || T.route(p, _b.copy(p).lerp(post, 0.5).setY(p.y));
    if (!path) return false;
    T.setWalk(r.a.ref, path, s.speed || WIT.run, 'report'); s.mode = 'report';
    this.log.push('replan'); return true;
  }
  face(r, hero) {
    const a = r.a; const p = a.pos(_b);
    if (a.kind === 'walker') a.ref.obj.rotation.y = Math.atan2(hero.x - p.x, hero.z - p.z);
  }

  // ---------------------------------------------------------------- caught: pay him, scare him off, let him go
  caught(r) {
    const g = this.g, H = this.H;
    r.state = 'caught'; this.counts.caught++; this.log.push('caught');
    if (r.a.kind === 'walker') { const s = r.a.ref.tl; s.walking = false; r.a.ref.amount = 0; }
    const price = WIT.price[r.kind] ?? 0.5;
    const opts = [];
    if (H.canPay(price)) opts.push({ id: 'pay', label: this.w('pay', price) });
    opts.push({ id: 'scare', label: this.w('scare') }, { id: 'let', label: this.w('let_go') });
    this.parley = { r, opts, price };
    g.hud.choices(opts, (id) => this.pick(id));
    this.toast(this.w('caught'));
    const h = H.hero(); if (h && h.social) h.social.say(r.a, this.w('plead'));
  }
  updateParley() {
    const r = this.parley.r; const g = this.g;
    if (r.state !== 'caught' || r.a.gone || r.a.down) { this.closeParley(); return; }
    if (fd(r.a.pos(_a), g.state.pos) > WIT.freeM + 0.5) this.pick('let');            // walked off: he runs on
  }
  closeParley() { if (!this.parley) return; this.parley = null; if (!this.g.choice) this.g.hud.choices(null); }
  pick(id) {
    const P = this.parley; if (!P) return;
    const r = P.r; const H = this.H, g = this.g; const h = H.hero();
    this.closeParley();
    if (id === 'pay' && H.pay(P.price, 'witness')) {
      if (h) h.addDharma(-1, 'paid a witness');
      this.counts.paid++; this.toast(this.w('paid')); this.end(r, 'paid'); return;
    }
    if (id === 'scare') {
      if (h) h.addDharma(-2, 'scared a witness');
      this.counts.scared++; this.toast(this.w('scared')); this.end(r, 'scared'); return;
    }
    // let go: he runs on (not caught again till the hero has been off him)
    r.state = 'run'; r.freeAt = r.t + 3; r.stuckT = 0; r.lastP.copy(r.a.pos(_a)); this.log.push('let go');
    if (r.a.kind === 'walker') { const s = r.a.ref.tl; if (s.path && s.path.length) { s.walking = true; r.a.ref.moving = true; } else this.replan(r, r.a.pos(_a), g.sceneOf(r.post)); }
  }
  // a blow on a witness on his way: he will not tell now (the blow is a crime of its own)
  struck(victimId) {
    if (!victimId) return;
    const r = this.active().find((x) => x.a.id === victimId || 'mission:' + (x.a.ref && x.a.ref.id) === victimId);
    if (!r) return;
    if (this.parley && this.parley.r === r) this.closeParley();
    this.counts.stopped++; this.toast(this.w('stopped')); this.end(r, 'scared');
  }

  // ---------------------------------------------------------------- he got there: the watch is told
  arrive(r) {
    const g = this.g, H = this.H;
    this.counts.told++; this.log.push('told ' + r.kind);
    const near = fd(g.heroF0(), r.crime) < WIT.near;
    this.end(r, 'told');
    H.report(r.kind, r.crime, near, r.look);
    this.toast(this.w(near ? 'told' : 'told_gone'));
  }
  // done with him: the mark off, back to the street (home, away in fear, or where he lies)
  end(r, how) {
    const g = this.g, a = r.a;
    if (this.parley && this.parley.r === r) this.closeParley();
    if (r.mark) { r.mark.removeFromParent(); r.mark.material.dispose(); r.mark = null; }
    g.hud.clearBlip('witness:' + r.id); g.hud.clearBlip('watchpost:' + r.id);
    r.state = 'home'; r.t = 0; r.how = how; this.log.push('end ' + how);
    if (a.kind === 'walker') {
      const T = this.town(); const n = a.ref; const s = n.tl;
      if (T && s) {
        s.walking = false; s.why = ''; s.path = []; s.kind = 'dodge'; s.spot = null; n.amount = 0;
        if (a.down) { s.mode = 'stay'; s.timer = 8; }
        else if (how === 'scared') { s.danger = g.state.pos.clone(); s.calmAt = T.t + 15 + Math.random() * 10; s.mode = 'stay'; T.flee(n, g.state.pos); }
        else { s.mode = 'stay'; s.timer = how === 'told' ? 3 : 1.5; n.moving = false; n.baseYaw = n.obj.rotation.y; }
      }
      const i = this.list.indexOf(r); if (i >= 0) this.list.splice(i, 1);
      return;
    }
    // a mission person: home at a walk (drive), then his own mind again
    r.ai0 = a.ref.ai;
    if (a.down || a.gone) { a.ref.ai = r.prevAi; const i = this.list.indexOf(r); if (i >= 0) this.list.splice(i, 1); }
  }
  // a fine, a bribe, the cells, seized, a new mission: what they would tell is forgiven; they go home
  forgive() { for (const r of this.active()) this.end(r, 'forgiven'); this.closeParley(); }
  reset() { this.forgive(); for (const r of this.list) if (r.a.kind === 'mission' && r.a.ref.ai === r.ai0) r.a.ref.ai = r.prevAi; this.list = []; }

  // the radar: the witness (a pulsing "!") and the post he runs to
  drawBlips(now) {
    const g = this.g; this.blipT = 0.25;
    for (const r of this.list) {
      if (r.state !== 'run' && r.state !== 'caught') continue;
      const p = r.a.pos(_a).sub(g.root.position);
      g.hud.setBlip('witness:' + r.id, { pos: g.f0ToKm(p), kind: 'witness' });
      if (now || !g.hud.blips.has('watchpost:' + r.id)) g.hud.setBlip('watchpost:' + r.id, { pos: g.f0ToKm(r.post), kind: 'watchpost' });
    }
  }
  // ---------------------------------------------------------------- hooks for the automatic test (test_witness.mjs)
  testApi() {
    const Wt = this, g = this.g;
    return {
      state: () => Wt.state(),
      // the hero put dist m in front of the first witness on his way, facing him (he is caught at once)
      catchUp: (dist = 1.5) => {
        const r = Wt.active()[0]; if (!r) return null;
        const p = r.a.pos(V()); const h = Wt.H.hero(); const f = V(Math.sin(r.a.yaw || 0), 0, Math.cos(r.a.yaw || 0));
        const q = h ? h.freeSpot(p.clone().addScaledVector(f, dist), 1.5, 0.3) : p; g.state.pos.copy(q); g.state.yaw = g.state.camYaw = Math.atan2(p.x - q.x, p.z - q.z); g.state.speed = 0;
        return r.a.name();
      },
      pick: (id) => Wt.pick(id),
      // the camera behind the hero looks at the first witness on his way
      faceRunner: () => { const r = Wt.active()[0]; if (!r) return false; const p = r.a.pos(V()); const q = g.state.pos; g.state.yaw = g.state.camYaw = Math.atan2(p.x - q.x, p.z - q.z); return true; },
      // a guard of the town (a mission person, not of the watch) dist m from the hero, side metres to his right
      guard: (dist = 6, side = 0) => {
        const id = g.spawnNpc({ npcId: 'npc_x_gate_guard', model: 'watchman', localId: 'gate_guard', entityId: 'test_gate_guard' });
        const n = g.npcs.get(id); if (!n) return null; const st = g.state; const y = st.yaw;
        const p = st.pos.clone().add(V(Math.sin(y) * dist + Math.cos(y) * side, 0, Math.cos(y) * dist - Math.sin(y) * side));
        const gy = g.world.heightAt(p, false); if (gy !== null) p.y = gy;
        g.placeNpc(n, p.sub(g.root.position)); n.ai = () => true; n.task = null;
        const dress = () => { if (!g.npcs.has(id)) return; if (n.loaded) Wt.H.dress(n); else setTimeout(dress, 300); }; dress();
        return id;
      },
      dropGuard: () => { if (g.npcs.has('test_gate_guard')) g.despawnNpc('test_gate_guard'); },
      // walker i (of those standing) taken where nobody is (no one within 40 m), or back to his place
      alone: (i = 0) => {
        const h = Wt.H.hero(); const list = h.walkers().filter((n) => !n.sitting); const n = list[i % list.length]; if (!n) return null;
        const from = n.obj.position.clone(); const others = actorsNear(h, from, 400).filter((a) => a.ref !== n);
        for (let k = 0; k < 24; k++) {
          const a = (k / 24) * Math.PI * 2, d = 90 + (k % 3) * 30;
          const q = V(from.x + Math.sin(a) * d, from.y, from.z + Math.cos(a) * d); const gy = g.world.heightAt(q, false); if (gy === null) continue; q.y = gy;
          if (others.some((o) => fd(o.pos(_a), q) < 40)) continue;
          Wt.back = { n, p: from, home: n.tl ? n.tl.home.clone() : null };
          n.obj.position.copy(q); if (n.tl) { n.tl.home.copy(q); n.tl.timer = 60; }
          return n.c.short;
        }
        return null;
      },
      back: () => { const b = Wt.back; if (!b) return; b.n.obj.position.copy(b.p); if (b.home && b.n.tl) b.n.tl.home.copy(b.home); Wt.back = null; },
      forgive: () => Wt.forgive(),
    };
  }
  state() {
    const g = this.g; const hero = g.state.pos;
    return { counts: { ...this.counts }, log: this.log.slice(-12), line: this.lastLine || null, said: this.said.slice(), parley: this.parley ? this.parley.opts.map((o) => o.id) : null,
      runners: this.list.map((r) => ({ id: r.id, name: r.a.name(), kind: r.kind, state: r.state, how: r.how || null, actor: r.a.kind, dist: Math.round(fd(r.a.pos(_a), hero) * 10) / 10,
        left: r.post ? Math.round(fd(r.a.pos(_a), g.sceneOf(r.post)) * 10) / 10 : null, mark: !!r.mark, blip: g.hud.blips.has('witness:' + r.id), post: g.hud.blips.has('watchpost:' + r.id),
        mode: r.a.kind === 'walker' && r.a.ref.tl ? r.a.ref.tl.mode : null })) };
  }
}
