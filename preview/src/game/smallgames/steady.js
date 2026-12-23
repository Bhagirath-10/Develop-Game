// Keep it steady: hold and the value climbs, let go and it falls; keep it inside the gold band until the ring is full.
// Embers and the conch (breath), a broken leg, a frightened mare or team, oil on a turning axle, cloth round a wheel.
import { W, H, GOLD, CREAM, clamp, lerp, ease, mixC, lg, rg, disc, oval, line, shape, blob, limb, land, wheel, fist, arm, gauge, horse, halterAt, wood } from './art.js';

const JOLTS = { leg: 1, mare: 1, team: 1 };
export class Steady {
  static waits = true;
  constructor(G, part) {
    this.G = G; this.part = part; this.s = part.scene; const D = clamp(Math.round(G.D), 0, 4), p = G.mg.params;
    this.half = [0.19, 0.18, 0.155, 0.13, 0.115][D]; this.speed = [0.45, 0.5, 0.75, 1.0, 1.2][D];
    const whole = Number(p.seconds) > 0 ? Math.min(20, Number(p.seconds)) * 0.62 / Math.max(1, G.mg.need) : G.single ? 5.2 : G.mg.need >= 3 ? 2.6 : 3.6;
    this.fill = clamp(whole, 2.4, 6.5); this.limit = this.fill * 2.1 + 2.2; this.v = 0.34; this.vy = 0; this.t = 0; this.inT = 0; this.lowT = 0; this.highT = 0; this.held = false; this.ph = G.rnd() * 6; this.end = null; this.next = 1.6 + G.rnd(); this.jolt = 0; this.turn = 0; this.snd = 0;
  }
  get hint() { return 'h_steady_' + this.s; }
  buttons() { return [{ k: 'hold', label: 'hold', hold: true }]; }
  get mid() { return 0.54 + 0.15 * Math.sin(this.t * this.speed + this.ph) * Math.min(1, this.t / 2); }
  get inside() { return Math.abs(this.v - this.mid) <= this.half; }
  step(dt) {
    this.t += dt; if (this.end) { this.end.t += dt; this.vy *= 0.9; return; }
    this.vy += (this.held ? 2.3 : -1.9) * dt; this.vy -= this.vy * 2.6 * dt; this.jolt = Math.max(0, this.jolt - dt * 2.5);
    if (JOLTS[this.s] && this.t > this.next) { this.next = this.t + 2 + this.G.rnd() * 1.4; this.jolt = 1; this.vy += (this.G.rnd() > 0.5 ? 1 : -1) * (0.16 + 0.05 * this.G.D); this.G.snd(this.s === 'leg' ? 'gasp' : 'snort', { gain: 0.4 }); }
    this.v = clamp(this.v + this.vy * dt); if (this.v === 0 || this.v === 1) this.vy *= 0.3;
    if (this.inside) this.inT += dt; else if (this.v < this.mid) this.lowT += dt; else this.highT += dt;
    this.turn += dt * (0.6 + (this.inside ? 0.8 : 0)); this.snd -= dt; if (this.held && this.snd <= 0) { this.snd = 0.7; const n = { embers: 'winnow', conch: 'winnow', oil: 'step_water', cloth: 'step_grass' }[this.s]; if (n) this.G.snd(n, { gain: 0.3 }); }
    if (this.inT >= this.fill) { this.end = { ok: true, t: 0 }; if (this.s === 'conch') this.G.snd('dhol_dagga', { gain: 0.7, rate: 0.55 }); if (this.s === 'mare' || this.s === 'team') this.G.snd('snort', { gain: 0.5, rate: 0.8 }); this.G.over(true, this.s + '_ok'); }
    else if (this.t >= this.limit) { this.end = { ok: false, t: 0 }; this.G.over(false, this.s + (this.highT > this.lowT ? '_high' : '_low')); }
  }
  down() { this.held = true; }
  up() { this.held = false; }
  bot(bad) { if (this.end) return; const want = bad ? true : this.v + this.vy * 0.22 < this.mid; if (want !== this.held) { if (want) this.G.down(0); else this.G.up(0); } }
  draw(c) {
    this[this.s](c, this.v);
    const m = this.mid; gauge(c, 400, 24, 112, this.v, m - this.half, m + this.half, { side: -1 });
    // how long it was steady: a ring that fills; the time left: a line that shrinks
    const q = clamp(this.inT / this.fill), x = 34, y = 34; disc(c, x, y, 21, 'rgba(10,6,3,0.72)'); c.beginPath(); c.arc(x, y, 15, 0, 7); c.lineWidth = 6; c.strokeStyle = 'rgba(241,227,196,0.18)'; c.stroke(); c.beginPath(); c.arc(x, y, 15, -Math.PI / 2, -Math.PI / 2 + q * Math.PI * 2); c.strokeStyle = this.inside ? '#ffd873' : GOLD; c.lineCap = 'butt'; c.stroke();
    if (q >= 1) line(c, [[x - 6, y], [x - 1.5, y + 5], [x + 7, y - 6]], 3, '#ffd873');
    const left = clamp(1 - this.t / this.limit); c.fillStyle = 'rgba(241,227,196,0.15)'; c.fillRect(0, H - 3, W, 3); c.fillStyle = left < 0.25 ? '#c8553d' : 'rgba(217,164,65,0.8)'; c.fillRect(0, H - 3, W * left, 3);
  }
  face(c, x, y, k, puffed) {   // his own face, blowing, from the side (looks left)
    const s = '#b0784a'; limb(c, x + 14 * k, y + 14 * k, x + 34 * k, y + 60 * k, 14 * k, 20 * k, s); oval(c, x, y, 21 * k, 25 * k, 0.1, s); c.beginPath(); c.ellipse(x + 7 * k, y - 6 * k, 23 * k, 23 * k, 0, Math.PI * 1.28, Math.PI * 2.5); c.fillStyle = '#1d130c'; c.fill(); disc(c, x + 20 * k, y - 25 * k, 11 * k, '#1d130c');
    blob(c, [[x - 17 * k, y - 4 * k], [x - 28 * k, y + 3 * k], [x - 19 * k, y + 6 * k]], s); disc(c, x - 10 * k, y - 5 * k, 2.2 * k, '#140b05'); line(c, [[x - 15 * k, y - 11 * k], [x - 5 * k, y - 11 * k]], 2.6 * k, '#1d130c'); oval(c, x - 8 * k, y + 11 * k, (8 + 5 * puffed) * k, (7 + 3 * puffed) * k, 0, '#bb8453'); line(c, [[x - 20 * k, y + 9 * k], [x - 9 * k, y + 8 * k]], 2.6 * k, '#1d130c'); oval(c, x - 19 * k, y + 13 * k, 3 * k, 2.2 * k, 0, '#7a3b2a');
  }
  embers(c, v) {
    c.fillStyle = lg(c, 0, 0, 0, H, '#120d0c', '#241710'); c.fillRect(0, 0, W, H); const g = clamp(v * 1.1); c.fillStyle = rg(c, 170, 118, 190, `rgba(255,130,40,${0.08 + g * 0.5})`, 'rgba(255,120,30,0)'); c.fillRect(0, 0, W, H);
    blob(c, [[74, 116], [86, 146], [130, 160], [214, 160], [256, 146], [268, 116], [170, 126]], '#7a4c2c', '#1f1108', 1.6); line(c, [[92, 140], [170, 152], [250, 140]], 1.4, 'rgba(255,200,130,0.3)'); oval(c, 171, 116, 97, 14, 0, '#160c07');
    for (let i = 0; i < 34; i++) { const x = 88 + ((i * 53) % 168), y = 110 + ((i * 31) % 14), f = 0.5 + 0.5 * Math.sin(this.t * 4 + i * 1.9); const h = g * (0.7 + 0.3 * f); blob(c, [[x - 8, y + 3], [x - 5, y - 5], [x + 4, y - 6], [x + 8, y + 2], [x, y + 6]], h < 0.5 ? mixC('#4a4340', '#a5301a', h * 2) : mixC('#a5301a', '#ffb347', h * 2 - 1), 'rgba(20,8,4,0.55)', 0.6); }
    const ok = this.end && this.end.ok ? ease(this.end.t * 2) : 0; for (let i = 0; i < 7; i++) { const h = (this.inside ? 12 : 3) * (0.5 + 0.5 * Math.sin(this.t * 8 + i * 2)) + ok * 44 * (0.7 + 0.3 * Math.sin(this.t * 9 + i)); if (h < 3) continue; const x = 120 + i * 17; c.beginPath(); c.moveTo(x - 7, 114); c.quadraticCurveTo(x - 6, 114 - h * 0.6, x + Math.sin(this.t * 6 + i) * 4, 114 - h); c.quadraticCurveTo(x + 6, 114 - h * 0.5, x + 7, 114); c.fillStyle = `rgba(255,${160 + i * 8},70,0.6)`; c.fill(); }
    if (v > this.mid + this.half) for (let i = 0; i < 7; i++) { const q = (this.t * 0.6 + i / 7) % 1; disc(c, 110 + i * 20 + Math.sin(q * 5 + i) * 8, 104 - q * 90, 8 + q * 15, `rgba(130,122,116,${0.35 * (1 - q)})`); }
    const p = this.held ? 1 : 0; this.face(c, 326, 56, 1.05, p); if (p) for (let i = 0; i < 6; i++) { const q = (this.t * 2.2 + i / 6) % 1, x = lerp(300, 200, q), y = lerp(70, 104, q) + (i % 3 - 1) * 5 * q; line(c, [[x, y], [x - 12, y + 4]], 1.8, `rgba(241,227,196,${0.6 * (1 - q)})`); }
  }
  conch(c, v) {
    land(c, 128, { night: true }); for (let i = 0; i < 6; i++) { shape(c, [[20 + i * 40, 128], [36 + i * 40, 104 - (i % 2) * 6], [52 + i * 40, 128]], '#2e2a2e', '#141216', 1); if (i % 2) disc(c, 36 + i * 40, 124, 2.4, '#ffb347'); }
    const p = this.held ? 1 : 0; this.face(c, 300, 62, 1.15, p); // the shell
    c.save(); c.translate(236, 82); c.rotate(-0.12); blob(c, [[44, -5], [22, -20], [-14, -26], [-46, -12], [-54, 6], [-30, 22], [6, 18], [30, 7]], lg(c, 0, -26, 0, 24, '#fff6e2', '#e8d2ac', '#a98a5f'), '#4a3420', 1.4); for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(-24 + i * 15, -3, 6 - i, 20 - i * 3.6, 0.15, -1.5, 1.6); c.strokeStyle = 'rgba(110,76,40,0.55)'; c.lineWidth = 1.3; c.stroke(); } blob(c, [[-50, -4], [-34, -10], [-8, 8], [-26, 18], [-46, 12]], '#d98f6f', 'rgba(90,40,20,0.6)', 1); line(c, [[38, -6], [30, 6]], 3, GOLD); c.restore();
    arm(c, 330, 168, 250, 104, 13, 8); fist(c, 248, 102, 1.8, 2.6);
    const amp = clamp(v); for (let i = 0; i < 5; i++) { const q = (this.t * (0.7 + amp) + i / 5) % 1; if (!p && !this.inside) break; c.beginPath(); c.arc(184, 90, 14 + q * 90, Math.PI * 0.78, Math.PI * 1.22); c.lineWidth = 3.4 * (1 - q) * (0.4 + amp); c.strokeStyle = v > this.mid + this.half ? `rgba(200,85,61,${0.8 * (1 - q)})` : this.inside ? `rgba(255,216,115,${0.9 * (1 - q)})` : `rgba(200,200,205,${0.35 * (1 - q)})`; c.stroke(); }
  }
  leg(c, v) {
    c.fillStyle = lg(c, 0, 0, 0, H, '#3a2719', '#6b4727'); c.fillRect(0, 0, W, H); for (let i = 0; i < 7; i++) line(c, [[0, 96 + i * 11], [W, 92 + i * 11.6]], 1, 'rgba(20,10,4,0.25)'); shape(c, [[0, 92], [380, 84], [440, 130], [440, 160], [0, 160]], '#9c7a4b', '#3a2310', 1.5); for (let i = 0; i < 30; i++) line(c, [[i * 15, 94], [i * 15 + 14, 160]], 1, 'rgba(60,34,12,0.3)');
    const j = this.jolt * Math.sin(this.t * 45) * 3, off = (v - this.mid) * 34, y = 106 + j; const sk = '#a8713f';
    limb(c, 430, 104, 262, y - 6 + off * 0.2, 25, 18, lg(c, 0, y - 24, 0, y + 22, '#c58a55', sk, '#6f4526')); limb(c, 262, y - 6 + off * 0.2, 118, y + off * 0.6, 17, 10, lg(c, 0, y - 18, 0, y + 18, '#c58a55', sk, '#6f4526')); blob(c, [[122, y + 11 + off * 0.6], [100, y + 12 + off * 0.6], [84, y - 26 + off * 0.6], [94, y - 34 + off * 0.6], [108, y - 12 + off * 0.6], [126, y - 9 + off * 0.6]], sk, 'rgba(50,25,10,0.6)', 1); limb(c, 438, 102, 340, 98, 30, 27, '#d8c79e');
    // the splints and the binding cloth, laid as he holds still
    const q = clamp(this.inT / this.fill); line(c, [[146, y - 19 + off * 0.4], [246, y - 24 + off * 0.3]], 6, '#d2a563'); line(c, [[146, y + 17 + off * 0.4], [246, y + 13 + off * 0.3]], 6, '#b78544'); for (let i = 0; i < Math.floor(q * 6 + 0.02); i++) { const x = 156 + i * 16; line(c, [[x, y - 24 + off * 0.35], [x + 5, y + 19 + off * 0.35]], 8, i % 2 ? '#efe2c2' : '#dccba2', 'butt'); }
    const pr = clamp(v) * 8; arm(c, 70, -14, 138, y - 26 + off * 0.5 + pr * 0.4, 13, 9); fist(c, 138, y - 20 + off * 0.5 + pr * 0.4, 2.1, 1.45); arm(c, 330, -14, 262, y - 32 + pr * 0.4, 13, 9); fist(c, 262, y - 27 + pr * 0.4, 2.1, 1.75);
  }
  mare(c, v) {
    land(c, 118); const calm = clamp(this.inT / this.fill), err = (v - this.mid) / this.half; const up = clamp(0.95 - calm * 0.8 + this.jolt * 0.3 + (err > 1 ? 0.35 : 0)), x = 142 + clamp(-err, -1.4, 1.4) * 10 + Math.sin(this.t * 1.7) * 3, y = 82; const ear = clamp(up + (this.jolt > 0.1 ? 0.5 : 0)), face = 1;
    blob(c, [[-20, 170], [-16, 110], [40, 92], [100, 104], [120, 170]], '#6d4122'); horse(c, x, y, 0.98, { up, ear, face });
    const h = halterAt(x, y, 0.98, up, face), hand = [326 + v * 34, 92 - v * 12]; const sag = clamp(1 - v) * 40; c.beginPath(); c.moveTo(h[0], h[1]); c.quadraticCurveTo((h[0] + hand[0]) / 2, Math.max(h[1], hand[1]) + sag, hand[0], hand[1]); c.lineWidth = 4; c.strokeStyle = '#3a2310'; c.stroke(); c.lineWidth = 2; c.strokeStyle = '#d9b06a'; c.stroke();
    arm(c, 452, 150, hand[0] + 8, hand[1] + 6, 13, 8.5); fist(c, hand[0], hand[1], 1.9, 3.3); arm(c, 460, 176, hand[0] + 36, hand[1] + 24, 13, 8.5); fist(c, hand[0] + 28, hand[1] + 18, 1.9, 3.3);
  }
  team(c, v) {
    land(c, 104, { sun: 220 }); const calm = clamp(this.inT / this.fill), err = (v - this.mid) / this.half; const hand = [[196, 146 + v * 6], [244, 146 + v * 6]];
    // from the chariot: two necks and heads seen from behind, turning as they tremble
    for (const [i, x0, col] of [[0, 132, '#c9b99a'], [1, 308, '#8d8375']]) { const tr = this.jolt * Math.sin(this.t * 40 + i * 2) * 4 + Math.sin(this.t * 1.5 + i * 2) * 5 * (1 - calm * 0.7), up = (err < -1 ? -8 : 0) + (err > 1 ? -18 : 0) - (1 - calm) * 8, x = x0 + tr, y = 66 + up;
      blob(c, [[x0 - 46, 170], [x0 - 42, 118], [x - 17, y + 24], [x - 13, y + 4], [x + 13, y + 4], [x + 17, y + 24], [x0 + 42, 118], [x0 + 46, 170]], lg(c, x0 - 40, 0, x0 + 40, 0, '#4d4338', col, '#5d5246')); line(c, [[x0, 164], [x, y + 16]], 9, '#2b2119'); for (let k = 0; k < 7; k++) line(c, [[lerp(x0, x, k / 7), lerp(158, y + 20, k / 7)], [lerp(x0, x, k / 7) + (k % 2 ? 9 : -9), lerp(158, y + 20, k / 7) + 9]], 3, '#2b2119');
      const ear = 8 + 9 * (1 - calm); shape(c, [[x - 11, y + 4], [x - 13, y - ear], [x - 3, y]], col, '#3a2f25', 1); shape(c, [[x + 11, y + 4], [x + 13, y - ear], [x + 3, y]], col, '#3a2f25', 1); oval(c, x, y + 6, 13.5, 13, 0, col); oval(c, x + tr * 0.6, y + 2, 7, 4, 0, '#2b2119'); line(c, [[x - 14, y + 12], [x + 14, y + 12]], 3, GOLD);
      const h = hand[i]; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * 14, y + 13); c.quadraticCurveTo((x + h[0]) / 2 + s * 12, 118 + (1 - v) * 34, h[0], h[1]); c.lineWidth = 3; c.strokeStyle = '#d9b06a'; c.stroke(); } }
    c.fillStyle = wood(c, 0, 148, 0, 164); c.fillRect(0, 154, W, 8); arm(c, 150, 190, hand[0][0], hand[0][1], 14, 9); fist(c, hand[0][0], hand[0][1], 2, -1.4); arm(c, 292, 190, hand[1][0], hand[1][1], 14, 9); fist(c, hand[1][0], hand[1][1], 2, -1.7);
  }
  oil(c, v) {
    c.fillStyle = lg(c, 0, 0, 0, H, '#1c130d', '#3b2514'); c.fillRect(0, 0, W, H); c.fillStyle = rg(c, 60, 30, 170, 'rgba(255,180,90,0.35)', 'rgba(255,180,90,0)'); c.fillRect(0, 0, W, H);
    const y = 112; c.fillStyle = lg(c, 0, y - 24, 0, y + 24, '#b9804a', '#7a4d24', '#2f1c0c'); c.fillRect(0, y - 24, 370, 48); for (let i = 0; i < 9; i++) { const q = ((this.turn * 0.55 + i / 9) % 1); const yy = y - 24 + 48 * (0.5 - 0.5 * Math.cos(q * Math.PI)); c.fillStyle = `rgba(30,14,4,${0.35 * Math.sin(q * Math.PI)})`; c.fillRect(0, yy, 370, 2.4); }
    const wet = clamp(this.inT / this.fill); c.fillStyle = `rgba(255,214,130,${0.12 + wet * 0.3})`; c.fillRect(150 - 90 * wet, y - 17, 180 * wet + 30, 7); for (const x of [40, 330]) { c.fillStyle = wood(c, x - 20, 0, x + 26, 0); c.beginPath(); c.roundRect(x - 22, y - 38, 48, 76, 14); c.fill(); c.strokeStyle = '#1f1208'; c.lineWidth = 1.5; c.stroke(); line(c, [[x - 14, y - 36], [x - 14, y + 36]], 3, GOLD, 'butt'); line(c, [[x + 18, y - 36], [x + 18, y + 36]], 3, GOLD, 'butt'); }
    // the flask leans with the value; the stream is as thick as he pours
    const a = lerp(0.35, 1.25, v), fx = 236, fy = 34; c.save(); c.translate(fx, fy); c.rotate(-a); blob(c, [[-20, -4], [2, -20], [34, -20], [48, 0], [34, 20], [2, 20], [-20, 4]], lg(c, 0, -20, 0, 20, '#c97f4c', '#8b4a26', '#4c2411'), '#1f0f06', 1.4); limb(c, -14, 0, -30, 0, 6, 5, '#a8623a'); disc(c, -31, 0, 5.6, '#2a140a'); line(c, [[6, -18], [6, 18]], 2, GOLD); c.restore();
    const mx = fx - Math.cos(-a) * 31, my = fy + Math.sin(a) * 31; if (v > 0.12) { const w = 1 + v * 11, xx = mx - 3; c.beginPath(); c.moveTo(xx - w / 2, my); c.quadraticCurveTo(xx - w * 0.4 + Math.sin(this.t * 14), (my + y) / 2, xx - w * 0.35, y - 23); c.lineTo(xx + w * 0.35, y - 23); c.quadraticCurveTo(xx + w * 0.4 + Math.sin(this.t * 14 + 1), (my + y) / 2, xx + w / 2, my); c.fillStyle = 'rgba(255,205,96,0.92)'; c.fill(); oval(c, xx, y - 22, 8 + w * 1.4, 3, 0, 'rgba(255,205,96,0.8)'); if (v > this.mid + this.half) for (let i = 0; i < 4; i++) disc(c, xx - 26 + i * 17, y + 26 + ((this.t * 70 + i * 13) % 26), 2.6, 'rgba(255,205,96,0.8)'); }
    arm(c, 356, -12, fx + 24, fy + 2, 13, 8.5); fist(c, fx + 20, fy + 2, 1.9, 2.8);
  }
  cloth(c, v) {
    land(c, 126, { night: true }); const x = 176, y = 82, r = 66, q = clamp(this.inT / this.fill); oval(c, x, 150, 70, 7, 0, 'rgba(0,0,0,0.4)'); wheel(c, x, y, r, this.turn);
    c.beginPath(); c.arc(x, y, r * 0.94, -0.2, -0.2 + Math.max(0.05, q) * Math.PI * 2); c.lineWidth = r * 0.2; c.lineCap = 'butt'; c.strokeStyle = '#d9cba6'; c.stroke(); for (let i = 0; i < Math.floor(q * 26); i++) { const a = -0.2 + (i / 26) * Math.PI * 2; line(c, [[x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85], [x + Math.cos(a + 0.1) * r * 1.03, y + Math.sin(a + 0.1) * r * 1.03]], 1.4, 'rgba(90,66,36,0.7)'); }
    const s = [x + Math.cos(-0.2) * r, y + Math.sin(-0.2) * r], h = [326 + v * 26, 76 - v * 8]; const sag = clamp(1 - v) * 40; c.beginPath(); c.moveTo(s[0], s[1] - 7); c.quadraticCurveTo((s[0] + h[0]) / 2, (s[1] + h[1]) / 2 + sag, h[0], h[1] - 6); c.lineTo(h[0], h[1] + 7); c.quadraticCurveTo((s[0] + h[0]) / 2, (s[1] + h[1]) / 2 + sag + 15, s[0], s[1] + 8); c.closePath(); c.fillStyle = v > this.mid + this.half ? '#e6b9a0' : '#e8dcba'; c.fill(); c.strokeStyle = 'rgba(70,46,20,0.7)'; c.lineWidth = 1; c.stroke();
    arm(c, 456, 120, h[0] + 6, h[1] + 4, 13, 8.5); fist(c, h[0], h[1], 1.9, 3.2); arm(c, 456, 160, h[0] + 30, h[1] + 22, 13, 8.5); fist(c, h[0] + 24, h[1] + 14, 1.9, 3.2);
  }
}
void CREAM;
