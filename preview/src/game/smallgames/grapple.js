// Wrestling: read the other man's body and answer it.  He pushes: pull him past you.  He pulls: push with him.  He dives for
// a leg: press him down.  The bull is the same with its head: it swings left, right, or up.  A round is a few exchanges;
// the first time the right answer is shown.
import { W, H, GOLD, CREAM, clamp, lerp, ease, lg, rg, disc, oval, line, shape, blob, limb, land, man, fist, arm, puff } from './art.js';

const TELLS = ['push', 'pull', 'low'], ANSWER = { push: 'pull', pull: 'push', low: 'press' }, AGAINST = { push: 'push', pull: 'pull', low: 'press' };      // (the bull's head swings left: push right)
export class Grapple {
  static waits = true;
  constructor(G, part) {
    this.G = G; this.s = part.scene; this.bull = this.s === 'bull'; const D = G.D;
    this.window = D < 1 ? 2.7 : [2.5, 2.4, 1.9, 1.55, 1.25][Math.round(clamp(D, 0, 4))]; this.feint = D >= 3 ? 0.35 : 0;
    const m = G.mg; [this.need, this.lose] = G.single ? [3, D <= 1.5 ? 3 : 2] : m.need >= 3 ? [1, 1] : [2, 2];
    this.good = 0; this.bad = 0; this.t = 0; this.end = null; this.tell = null; this.pose = { push: 0, pull: 0, low: 0 }; this.res = null; this.wait = 0.9; this.lean = 0; this.teach = G.taught ? 0 : 1; this.last = null;
  }
  right(k) { return (this.bull ? AGAINST : ANSWER)[k]; }
  get hint() { return 'h_' + this.s; }
  buttons() { return ['pull', 'press', 'push'].map((k) => ({ k, label: this.bull ? { pull: 'left', press: 'down', push: 'right' }[k] : k, icon: { pull: 'l', press: 'd', push: 'r' }[k] })); }
  // which button glows: the first exchange teaches
  get glow() { return this.teach > 0 && this.tell && !this.tell.fake && !this.res ? this.right(this.tell.k) : null; }
  step(dt) {
    this.t += dt; const P = this.pose, k = this.tell && !this.res ? this.tell.show : null; for (const q of TELLS) P[q] += ((k === q ? 1 : 0) - P[q]) * Math.min(1, dt * 11);
    if (this.res) this.res.t += dt; if (this.end) { this.end.t += dt; return; }
    if (this.res) { if (this.res.t > 0.62) { this.res = null; this.tell = null; this.wait = 0.45 + this.G.rnd() * 0.5; } return; }
    if (!this.tell) { this.wait -= dt; if (this.wait <= 0) this.begin(); return; }
    const T = this.tell; T.t += dt; if (T.fake && T.t > this.feint) { T.fake = false; T.show = T.k; T.t = 0; this.G.snd('step_dirt', { gain: 0.5 }); this.G.say('sees_' + T.k, null, this.bull); }
    if (!T.fake && T.t > this.window * (this.teach > 0 ? 1.5 : 1)) this.answer(null);
  }
  begin() {
    let k = TELLS[Math.floor(this.G.rnd() * 3)]; if (k === this.last && this.G.rnd() < 0.7) k = TELLS[(TELLS.indexOf(k) + 1 + Math.floor(this.G.rnd() * 2)) % 3]; this.last = k;
    const fake = this.feint > 0 && this.teach <= 0 && this.G.rnd() < 0.4; this.tell = { k, show: fake ? TELLS[(TELLS.indexOf(k) + 1) % 3] : k, fake, t: 0 };
    this.G.snd(this.bull ? 'snort' : 'step_dirt', { gain: 0.5 }); if (!fake && !this.bull) this.G.say('sees_' + k, null);
  }
  choose(b) { if (this.end || this.res || !this.tell) return; this.answer(b); }
  answer(b) {
    const T = this.tell, ok = !T.fake && b === this.right(T.k); this.res = { ok, k: T.k, t: 0 }; this.teach--; if (this.teach <= 0) this.G.taught = true; if (ok) this.good++; else this.bad++;
    this.G.snd(ok ? 'hit_body' : 'hit_ground', { gain: 0.7 }); const why = this.s + '_' + (ok ? 'ok' : b === null ? 'slow' : T.k);
    if (this.good >= this.need || this.bad >= this.lose) { this.end = { ok: this.good >= this.need, t: 0 }; this.G.snd('hit_ground', { gain: 0.8 }); this.G.over(this.end.ok, why); } else if (!ok) this.G.say(why, false);
  }
  down() {} up() {}
  bot(bad) { if (this.end || this.res || !this.tell || this.tell.fake || this.tell.t < 0.12) return; const r = this.right(this.tell.k); this.answer(bad ? (r === 'pull' ? 'push' : 'pull') : r); }
  draw(c) {
    if (this.bull) this.drawBull(c); else this.men(c);
    // the exchanges of this fall: gold his, red mine
    if (this.need > 1) for (let i = 0; i < this.need; i++) disc(c, 20 + i * 15, 18, 5, i < this.good ? '#ffd873' : 'rgba(10,6,3,0.55)'); if (this.lose > 1) for (let i = 0; i < this.lose; i++) disc(c, W - 20 - i * 15, 18, 5, i < this.bad ? '#c8553d' : 'rgba(10,6,3,0.55)');
    if (this.tell && !this.res && !this.tell.fake) { const q = clamp(1 - this.tell.t / (this.window * (this.teach > 0 ? 1.5 : 1))); c.fillStyle = 'rgba(10,6,3,0.6)'; c.fillRect(W / 2 - 60, 8, 120, 6); c.fillStyle = q < 0.3 ? '#c8553d' : GOLD; c.fillRect(W / 2 - 60 * q, 8, 120 * q, 6); }
  }
  men(c) {
    land(c, 112, { sun: 90 }); oval(c, 220, 142, 190, 17, 0, 'rgba(214,170,110,0.35)'); c.beginPath(); c.ellipse(220, 142, 186, 16, 0, 0, 7); c.strokeStyle = 'rgba(217,164,65,0.4)'; c.lineWidth = 1.5; c.stroke();
    for (let i = 0; i < 15; i++) { const x = 14 + i * 30; if (x > 175 && x < 265) continue; limb(c, x, 116, x, 100, 8, 5.5, ['#6b3f24', '#8a5b34', '#5a4a34'][i % 3]); disc(c, x, 92 - (i % 2), 5.4, '#4a2c18'); }
    const P = this.pose, r = this.res, e = this.end; const amt = r ? ease(r.t * 3.2) : 0; const br = Math.sin(this.t * 2.6) * 1.2;
    let sway = -P.push * 13 + P.pull * 15; const G0 = 142; let foeFall = 0, meFall = 0; if (r) { if (r.ok) sway += { push: -12, pull: 20, low: -4 }[r.k] * amt; else sway += { push: -26, pull: 18, low: -8 }[r.k] * amt; } if (e) { const q = ease(e.t * 2.3); if (e.ok) foeFall = q; else meFall = q; }
    const x = 220 + sway, low = P.low * (r && r.ok ? 1 : 1) + (r && r.k === 'low' ? 1 - amt * (r.ok ? 0 : 0.5) : 0);
    const L = clamp(low), press = r && r.ok && r.k === 'low' ? amt : 0;
    // his man on the right, red cloth; he on the left, white cloth
    const fh = [x + 34 + P.pull * 12 - P.push * 4, 92 + L * 13 + press * 10 + P.pull * 5 + br * 0.4], fn = [x + 13 + P.pull * 20 - P.push * 9 - L * 6, 58 + L * 32 + press * 12 + P.pull * 2 + br], mh = [x - 34 - P.push * 8 + P.pull * 6, 92 + P.push * 4 - br * 0.4], mn = [x - 13 - P.push * 14 + P.pull * 11 + L * 2, 58 - br + press * 9];
    const F = { face: -1, hip: fh, neck: fn, handF: L > 0.3 ? [lerp(mn[0] + 3, x - 30, L), lerp(72, 118, L)] : [mn[0] + 2 - P.pull * -2, mn[1] + 15], handB: L > 0.3 ? [lerp(mn[0] + 6, x - 24, L), lerp(62, 110, L)] : [mn[0] + 8, mn[1] + 4], footF: [252 + P.pull * 2 - P.push * 13 + (r ? sway * 0.4 : 0), G0 + 2], footB: [282 + P.pull * 6 + P.push * 10, G0 - 3] };
    const M = { face: 1, hip: mh, neck: mn, handF: press ? [lerp(fn[0] - 3, fn[0] + 6, press), lerp(fn[1] + 15, fn[1] + 1, press)] : [fn[0] - 2, fn[1] + (L > 0.3 ? 4 : 15)], handB: [fn[0] - 8, fn[1] + 4], footF: [188 - P.push * 3 + P.pull * 13, G0 + 2], footB: [158 - P.push * 10 - P.pull * 4, G0 - 3] };
    oval(c, x, 145, 82, 6, 0, 'rgba(0,0,0,0.35)');
    const fallen = (m, o, q, dir, px) => { c.save(); c.translate(px, G0); c.translate(dir * 32 * q, q * 2); c.rotate(dir * 1.42 * q); c.translate(-px, -G0); if (q > 0.35) { const up = (q - 0.35) * 1.5; m = { ...m, handF: [lerp(m.handF[0], m.neck[0] - dir * -6, up), lerp(m.handF[1], m.neck[1] - 30, up)], handB: [lerp(m.handB[0], m.neck[0] + dir * 26, up), lerp(m.handB[1], m.neck[1] + 8, up)] }; } man(c, m, o); c.restore(); };
    const fo = { skin: '#8f5b36', dark: '#5f3a20', cloth: '#a33b2a', clothDark: '#742718', sash: '#e8c878' }, mo = { skin: '#b98052', dark: '#84562f' };
    if (foeFall) { fallen(F, fo, foeFall, this.last === 'push' ? -1 : 1, this.last === 'push' ? 250 : 268); const q = foeFall; man(c, { ...M, neck: [lerp(mn[0], mh[0] + 4, q), lerp(mn[1], 54, q)], handF: [lerp(M.handF[0], mh[0] + 22, q), lerp(M.handF[1], 78, q)], handB: [lerp(M.handB[0], mh[0] - 10, q), lerp(M.handB[1], 82, q)] }, mo); puff(c, this.last === 'push' ? 190 : 330, 142, clamp(e.t * 1.4 - 0.4), 34, '214,178,126'); }
    else if (meFall) { const q = meFall; man(c, { ...F, neck: [lerp(fn[0], fh[0] - 4, q), lerp(fn[1], 54, q)], handF: [lerp(F.handF[0], fh[0] - 22, q), lerp(F.handF[1], 78, q)], handB: [lerp(F.handB[0], fh[0] + 10, q), lerp(F.handB[1], 82, q)] }, fo); fallen(M, mo, q, -1, 172); puff(c, 104, 142, clamp(e.t * 1.4 - 0.4), 34, '214,178,126'); }
    else { man(c, F, fo); man(c, M, mo); }
    // where his weight goes: an arrow of dust, large enough to be read at a glance
    const T = this.tell; if (T && !r) { const q = 0.75 + 0.25 * Math.sin(this.t * 9), col = `rgba(255,140,96,${q})`; const A = { push: [318, 84, Math.PI], pull: [300, 84, 0], low: [286, 52, Math.PI * 0.75] }[T.show]; if (A) { c.save(); c.translate(A[0], A[1]); c.rotate(A[2]); shape(c, [[-20, -7], [6, -7], [6, -16], [28, 0], [6, 16], [6, 7], [-20, 7]], col, '#2a120a', 1.5); c.restore(); } }
  }
  drawBull(c) {
    land(c, 104, { sun: 60 }); const P = this.pose, r = this.res, e = this.end, amt = r ? ease(r.t * 3.4) : 0, tr = Math.sin(this.t * 20) * 0.8; let a = -P.push * 0.42 + P.pull * 0.42, up = P.low * 20; const sunk = this.need ? (this.good / this.need) * 26 : 0; if (r && !r.ok) { a += (r.k === 'push' ? -0.35 : r.k === 'pull' ? 0.35 : 0) * amt; up += r.k === 'low' ? 14 * amt : 0; } const x = 220 + (P.pull - P.push) * 16 + tr, y = 70 + sunk - up + (e && e.ok ? ease(e.t * 2) * 12 : 0);
    // the body behind the head, the hump
    blob(c, [[92, 176], [104, 92], [150, 46], [220, 28], [290, 46], [336, 92], [348, 176]], lg(c, 0, 30, 0, 160, '#d9cdb8', '#a89880', '#7b6c57'), '#3a2f22', 1.4); oval(c, 220, 48, 44, 24, 0, '#cbbda4'); oval(c, 220, 156, 130, 8, 0, 'rgba(0,0,0,0.3)');
    c.save(); c.translate(x, y); c.rotate(a);
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 17, -18); c.bezierCurveTo(s * 58, -22, s * 74, -48, s * 62, -76); c.bezierCurveTo(s * 60, -50, s * 46, -34, s * 15, -32); c.closePath(); c.fillStyle = lg(c, s * 16, -20, s * 66, -70, '#8a7a62', '#efe6d2', '#3a2f26'); c.fill(); c.strokeStyle = '#2b2119'; c.lineWidth = 1.2; c.stroke(); blob(c, [[s * 20, -12], [s * 46, -10], [s * 52, 0], [s * 40, 6], [s * 22, -2]], '#b8a88e', '#3a2f22', 1); }
    blob(c, [[-22, -30], [22, -30], [27, -6], [18, 26], [15, 46], [-15, 46], [-18, 26], [-27, -6]], lg(c, -24, 0, 24, 0, '#b3a48b', '#e2d6c0', '#a39379'), '#3a2f22', 1.3); blob(c, [[-16, 34], [16, 34], [18, 48], [8, 56], [-8, 56], [-18, 48]], '#5f5144', '#2b2119', 1); for (const s of [-1, 1]) { oval(c, s * 7, 45, 3, 4, s * 0.4, '#1a120c'); oval(c, s * 18, -4, 4.4, 3.4 + P.low, s * 0.3, '#160e08'); disc(c, s * 18 - 1, -5, 1.1, '#fff1d8'); line(c, [[s * 11, -12], [s * 24, -9]], 2, '#4a3c2e'); } shape(c, [[0, -26], [5, -15], [0, -5], [-5, -15]], '#c8553d');
    line(c, [[-20, -26], [20, -26]], 3, GOLD); c.restore();
    // his hands on the horns
    for (const s of [-1, 1]) { const hx = x + Math.cos(a) * s * 57 - Math.sin(a) * -42, hy = y + Math.sin(a) * s * 57 + Math.cos(a) * -42; arm(c, 220 + s * 176, 176, hx + s * 6, hy + 5, 13, 8.5); fist(c, hx, hy, 1.85, s < 0 ? -0.5 : 3.6); }
    if (r && r.ok) { const q = clamp(r.t * 1.6); puff(c, 220, 140, q, 28, '214,178,126'); }
    const T = this.tell; if (T && !r) { const col = `rgba(255,140,96,${0.75 + 0.25 * Math.sin(this.t * 9)})`; const A = { push: [112, 40, Math.PI], pull: [328, 40, 0], low: [220, 22, -Math.PI / 2] }[T.show]; c.save(); c.translate(A[0], A[1]); c.rotate(A[2]); c.scale(0.86, 0.86); shape(c, [[-20, -7], [6, -7], [6, -16], [28, 0], [6, 16], [6, 7], [-20, 7]], col, '#2a120a', 1.5); c.restore(); }
  }
}
void H; void CREAM; void rg;
