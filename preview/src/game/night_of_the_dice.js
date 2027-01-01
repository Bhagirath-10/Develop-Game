// The Night of the Dice (docs/design/26-big-missions.md, 5.11), asked for with plain params of a goal; the C# runtime needs none of them
// (it counts the seconds of the goal), a mission without them pays nothing:
//   door   (defend)    he stands in the doorway and it is not enough: { "at": loc, "face": loc, "aside": loc, "who": id, "word": "hold" | "call" }.
//          The hand is on the button (R11 of the plan): for a breath the staff holds, then the ring closes under his thumb, and he is thrown
//          aside.  Nothing is lost by it: the goal is DONE by its own seconds whatever he does, and no word of "failed" is said.
//   tray   (collect with carry_to, a second way)   with the queen's tray in his arms he is a servant like any other: nobody who watches the
//          first way sees him.  { "past": id, "talk": conversation }: said once when he comes by that man.
//   shuts  (go_to)     a palace that shuts its doors for the night: so many of them fall shut behind him as he runs, each with its bar: 3.
//   slow   (drive_chariot)   he may drive badly: { "timer": t, "half": conversation }.  Nobody blames him; at half the clock and at
//          its end somebody beside him says a word, so that he knows he is doing it.  The flag is the file's own (on_exit, timer_expired).
// And over all three files of it: each time Shakuni says "Won", the nuts fall on the board: one sound.
import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import { Grip, LO } from './set_pieces.js';

export const NIGHT = 'night_of_the_dice';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const SAY = {
  hold: { en: 'Hold! Keep the staff across the door.', hi: 'दबाए रखें! लाठी द्वार पर अड़ी रहे।' }, call: { en: 'Hold to shout.', hi: 'पुकारने के लिए दबाए रखें।' },
  strong: { en: 'He is stronger than you.', hi: 'वह आपसे बलवान है।' }, unheard: { en: 'Nobody in the hall turns his head.', hi: 'सभा में कोई सिर नहीं घुमाता।' },
  time: { en: 'You gave them time. Nobody will ever prove it.', hi: 'आपने उन्हें समय दिया। कोई इसे कभी साबित नहीं कर पाएगा।' },
};
const WORD = { hold: ['HOLD', 'थामो'], call: ['CALL', 'पुकारो'] };

// ---------------------------------------------------------------- the rules, without a picture (preview/test_night_of_the_dice.mjs)
export const THROW_S = 6, BREATH_S = 2.2, SHUT_M = 26;
// The ring under his thumb: v 0..1, in the gold between LO and HI.  While he holds it comes into the gold and stays there for BREATH_S seconds; from
// then on it is pressed down however he holds.  At THROW_S it is over, whether he held or not: he cannot win this and he cannot lose it
export class Doorway {
  constructor() { this.v = 0.2; this.t = 0; this.held = false; this.slip = 0; this.through = false; this.weak = false; this.kept = 0; }
  get top() { return this.t < BREATH_S ? 0.68 : Math.max(0, 0.68 * (1 - (this.t - BREATH_S) / (THROW_S - BREATH_S - 0.6))); }
  get inGold() { return this.v >= LO && !this.slip; }
  step(dt) {
    if (this.through) return null; this.t += dt; const to = this.held ? this.top : 0; this.v = clamp(this.v + clamp(to - this.v, -dt * 1.4, dt * 1.6), 0, 1); if (this.held) this.kept += dt;
    if (this.t >= THROW_S) { this.through = true; this.v = 0; return 'through'; }
    if (!this.weak && this.t > BREATH_S && this.top < LO) { this.weak = true; this.slip = 1; return 'strong'; } return null;
  }
  bot() { return true; }
}
// the way he is thrown: from the door to the side of it, quick at first, k 0..1
export const thrown = (a, b, k) => { const q = 1 - (1 - clamp(k, 0, 1)) ** 2; return { x: a.x + (b.x - a.x) * q, z: a.z + (b.z - a.z) * q }; };
// what is said on a slow drive at t of T seconds: once at half of it, once at its end
export const slowWord = (t, T, said) => (t >= T && !said.end ? 'end' : t >= T / 2 && t < T && !said.half ? 'half' : null);

export class NightOfTheDice {
  constructor(sys) {
    this.sys = sys; this.g = sys.g; this.D = this.T = this.S = this.H = null; this.grip = null; this.log = []; const b = this.g.bus;
    b.on('ObjectiveStarted', (e) => this.begin(e.def)); for (const k of ['ObjectiveEnded', 'ObjectiveCompleted']) b.on(k, (e) => this.end(e.objectiveId)); for (const k of ['MissionEnded', 'MissionRetry', 'MissionSkipped']) b.on(k, () => this.clear());
    b.on('DialogueLine', (e) => this.line(e));
  }
  get mine() { const r = this.g.runner, d = r && r.ctx && r.ctx.def; return !!(d && d.big && d.big.id === NIGHT); }
  words(k) { return SAY[k][this.g.hud.lang] || SAY[k].en; }
  say(k, s = 2.4) { this.g.hud.toast(this.words(k), s); }
  sound(n, o) { try { audio.play(n, o); } catch { /* no sound */ } }
  // "Won": three nuts on the board, wherever he stands
  line(e) {
    if (!this.mine || !e || e.speaker !== 'npc_shakuni') return; const r = this.g.runner, c = r.ctx.conversation(e.conversation), l = c && c.lines[e.index]; if (!l || !/^Won/.test((l.text && l.text.en) || '')) return;
    for (const [d, k] of [[0, 1.9], [0.09, 2.2], [0.21, 2.05]]) this.sound('hit_wood', { gain: 0.34, rate: k, delay: d, prio: 2 }); this.nuts = (this.nuts || 0) + 1;
  }
  begin(d) {
    const p = d && d.params; if (!p) return;
    if (p.door) this.D = { id: d.id, c: p.door, S: new Doorway(), fresh: true, fall: 0 };
    if (p.tray) this.T = { id: d.id, c: p.tray, said: false };
    if (p.shuts) this.H = { id: d.id, n: Number(p.shuts), m: 0, was: null, shut: 0 };
    if (p.slow) this.S = { id: d.id, c: p.slow, said: {} };
  }
  end(id) { if (this.D && this.D.id === id) this.shut(); if (this.T && this.T.id === id) this.T = null; if (this.S && this.S.id === id) this.S = null; if (this.H && this.H.id === id) this.H = null; }
  clear() { this.shut(); this.T = this.S = this.H = null; }
  shut() { if (this.D && this.grip) this.grip.hide(); this.D = null; }
  talk(id) { const r = this.g.runner, c = r && r.ctx, v = id && c && c.conversation(id); if (v && !c.finishedConversations.has(v.id)) r.dialogue.play(v, c); }

  update(dt) {
    if (!(dt > 0) || !(this.D || this.T || this.S || this.H)) return; const g = this.g, playing = !g.cine && g.runner && g.runner.state === 'stage' && !this.sys.dark;
    if (this.D) this.door(dt, playing); if (this.T && playing) this.carry(); if (this.S && playing) this.drive(); if (this.H && playing) this.shuts();
  }

  // ---------------------------------------------------------------- the doorway
  door(dt, playing) {
    const D = this.D, g = this.g, c = D.c, S = D.S, at = g.locF0(c.at), face = g.locF0(c.face); if (!at || !face || !playing) return; const st = g.state;
    if (D.fresh) { D.fresh = false; D.yaw = Math.atan2(face.x - at.x, face.z - at.z); this.sys.putHero(g.onGround(at.clone()), D.yaw); st.camYaw = D.yaw; st.camPitch = -0.06; if (!this.grip) this.grip = new Grip(g); S.label = WORD[c.word] || WORD.hold; this.grip.show(S, this.words(c.word === 'call' ? 'call' : 'hold')); }
    if (D.fall) { this.falls(dt); return; }
    const k = Math.min(1, dt * 6), h = g.heroF0(); st.pos.x += (at.x - h.x) * k; st.pos.z += (at.z - h.z) * k; st.speed = 0; st.yaw = D.yaw;
    S.held = this.grip.held(); const said = S.step(dt); D.pose = (D.pose || 0) - dt;
    if (D.pose <= 0 && g.c.heroControls && g.c.heroControls.heroGesture) { D.pose = 0.9; g.c.heroControls.heroGesture(c.word === 'call' ? 'act_beckon' : 'act_stop', 1.3); }
    if (said === 'strong') { this.say(c.word === 'call' ? 'unheard' : 'strong', 2.6); if (c.word !== 'call') { this.sound('hit_wood', { gain: 0.8, rate: 0.7 }); this.shake(0.1); } }
    if (said === 'through') { this.grip.hide(); D.fall = 0.001; D.from = g.heroF0().clone(); D.to = c.aside ? g.locF0(c.aside) : null; if (c.word !== 'call') { this.sound('hit_body', { gain: 0.8 }); this.sound('hit_wood', { gain: 0.9, rate: 0.5, delay: 0.12 }); this.shake(0.22); } this.log.push({ kept: +S.kept.toFixed(1), word: c.word || 'hold' }); return; }
    this.grip.draw();
  }
  shake(k) { const f = this.g.feel; if (f && f.shake) f.shake(k); }
  // aside, bent over his hurt side; the camera stays on the doorway.  Who only called steps aside, he is not thrown
  falls(dt) {
    const D = this.D, g = this.g, st = g.state; D.fall += dt; st.speed = 0; if (!D.to) return; const T = D.c.word === 'call' ? 0.9 : 0.42, q = thrown(D.from, D.to, D.fall / T), h = g.heroF0(); st.pos.x += q.x - h.x; st.pos.z += q.z - h.z;
    if (!D.lies && D.fall >= T) { D.lies = true; if (D.c.word !== 'call' && g.c.heroControls) g.c.heroControls.heroGesture('act_wounded', 4); }
  }

  // ---------------------------------------------------------------- the queen's tray
  passes() { const T = this.T, L = this.sys.loads; return !!(T && L && L.on && L.def && L.def.id === T.id); }          // (game.js watcherSees)
  carry() { const T = this.T; if (T.said || !this.passes()) return; const n = this.sys.entities(T.c.past)[0]; if (n && n.pos && far(n.pos, this.g.heroF0()) < 7) { T.said = true; this.talk(T.c.talk); } }

  // ---------------------------------------------------------------- the slow drive
  drive() {
    const S = this.S, t = this.g.runner.ctx.timers.get(S.c.timer); if (!t) return; const k = slowWord(t.seconds - t.left, t.seconds, S.said); if (!k) return;
    S.said[k] = true; this.log.push({ slow: k }); if (k === 'half') this.talk(S.c.half); else this.say('time', 4);
  }
  // ---------------------------------------------------------------- the doors of the palace
  shuts() {
    const H = this.H, h = this.g.heroF0(); if (H.was) H.m += Math.min(3, far(h, H.was)); H.was = h.clone(); if (H.shut >= H.n || H.m < SHUT_M * (H.shut + 1)) return; H.shut++; const y = this.g.state.yaw, s = H.shut % 2 ? 1 : -1, p = this.g.sceneOf(h.clone().add(V(-Math.sin(y) * 7 + Math.cos(y) * 5 * s, 1.2, -Math.cos(y) * 7 - Math.sin(y) * 5 * s)));
    this.sound('hit_wood', { pos: p, gain: 1, rate: 0.42, ref: 8 }); this.sound('hit_wood', { pos: p, gain: 0.7, rate: 0.75, delay: 0.32, ref: 8 });
  }
  testApi() { return { door: this.D ? { t: +this.D.S.t.toFixed(1), v: +this.D.S.v.toFixed(2), down: !!this.D.fall } : null, tray: this.passes(), slow: this.S ? { ...this.S.said } : null, nuts: this.nuts || 0, log: this.log.slice(-10) }; }
}
