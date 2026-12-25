// Work only while nobody looks: hold to work at the strap or the rope, let go at once when the ears go up (or the guard
// turns).  Waiting costs nothing; working while they look loses the round.
import { W, H, GOLD, CREAM, clamp, lerp, ease, lg, rg, disc, oval, line, shape, blob, limb, land, wheel, fist, arm, horse, man } from './art.js';

export class Hush {
  constructor(G, part) {
    this.G = G; this.s = part.scene; const D = clamp(Math.round(G.D), 0, 4); this.warnS = [0.95, 0.9, 0.72, 0.6, 0.5][D]; this.work = G.mg.need >= 3 ? 2.35 : 2.8;
    this.q = 0; this.t = 0; this.held = false; this.end = null; this.state = 'calm'; this.left = 0.6 + G.rnd() * 0.45;      // (it looks up once at least before the work can be done: just holding never wins)
    this.a = 0; this.first = true; this.snd = 0;
  }
  get hint() { return 'h_hush_' + this.s; }
  buttons() { return [{ k: 'hold', label: 'hold', hold: true }]; }
  step(dt) {
    this.t += dt; const want = this.state === 'calm' ? 0 : this.state === 'warn' ? 0.55 : 1; this.a += (want - this.a) * Math.min(1, dt * 9);
    if (this.end) { this.end.t += dt; return; }
    // the beast's quiet runs out only while he works or for a while: nobody waits for ever
    this.left -= dt; if (this.left <= 0) {
      if (this.state === 'calm') { this.state = 'warn'; this.left = this.warnS * (this.first ? 1.35 : 1); this.first = false; this.G.snd({ deer: 'step_grass', horse: 'snort', rope: 'step_dirt' }[this.s], { gain: 0.6 }); }
      else if (this.state === 'warn') { this.state = 'look'; this.left = 0.8 + this.G.rnd() * 0.5; }
      else { this.state = 'calm'; this.left = 0.9 + this.G.rnd() * 1.1; }
    }
    if (this.held) {
      if (this.state === 'look') { this.end = { ok: false, t: 0 }; this.G.snd(this.s === 'rope' ? 'shout_halt' : 'hoof_dirt', { gain: 0.7 }); this.G.over(false, 'hush_' + this.s + '_bad'); return; }
      this.q += dt / this.work; this.snd -= dt; if (this.snd <= 0) { this.snd = 0.34; this.G.snd('step_grass', { gain: 0.28, rate: 1.4 }); }
      if (this.q >= 1) { this.end = { ok: true, t: 0 }; this.G.snd('ui_pickup', { gain: 0.4 }); this.G.over(true, 'hush_' + this.s + '_ok'); }
    }
  }
  down() { this.held = true; }
  up() { this.held = false; }
  bot(bad) { if (this.end) return; const want = bad ? true : this.state === 'calm' && this.left > 0.05; if (want !== this.held) { if (want) this.G.down(0); else this.G.up(0); } }
  draw(c) {
    this[this.s](c, ease(this.a), Math.min(1, this.q), this.held ? Math.sin(this.t * 22) * 2.4 : 0);
    // the sign over the beast, for whoever does not know its ears yet
    const x = { deer: 116, horse: 116, rope: 330 }[this.s], y = { deer: 22, horse: 20, rope: 20 }[this.s]; if (this.state !== 'calm' && !(this.end && this.end.ok)) { const red = this.state === 'look'; shape(c, [[x, y - 14], [x + 14, y + 10], [x - 14, y + 10]], red ? '#c8553d' : GOLD, '#17100a', 1.5); c.fillStyle = '#17100a'; c.fillRect(x - 1.6, y - 6, 3.2, 8.5); c.fillRect(x - 1.6, y + 4.4, 3.2, 3.2); }
    // what is done
    c.fillStyle = 'rgba(10,6,3,0.72)'; c.beginPath(); c.roundRect(236, 141, 190, 12, 6); c.fill(); c.fillStyle = this.held ? '#ffd873' : GOLD; c.beginPath(); c.roundRect(238, 143, Math.max(4, 186 * clamp(this.q)), 8, 4); c.fill();
  }
  strap(c, x, y, w, q, jig, col = '#6b4527') {    // a strap with a buckle of bone that opens, or is cut through
    line(c, [[x, y], [x + w * (0.5 - q * 0.04), y + q * 6]], 13, '#22130a', 'butt'); line(c, [[x, y - 1], [x + w * (0.5 - q * 0.04), y + q * 6 - 1]], 9, col, 'butt'); line(c, [[x + w * (0.5 + q * 0.04), y + q * 8], [x + w, y]], 13, '#22130a', 'butt'); line(c, [[x + w * (0.5 + q * 0.04), y + q * 8 - 1], [x + w, y - 1]], 9, col, 'butt'); c.save(); c.translate(x + w * 0.5 + jig, y + q * 7); c.rotate(q * 0.9); c.beginPath(); c.roundRect(-10, -10, 20, 20, 5); c.strokeStyle = '#efdcb4'; c.lineWidth = 4; c.stroke(); line(c, [[-2, -11], [-2, 11]], 3, '#cbb283'); c.restore();
  }
  deer(c, a, q, jig) {
    land(c, 112, { sun: 300 }); c.strokeStyle = '#7d7a3a'; for (let i = 0; i < 50; i++) line(c, [[i * 9, 118 + (i % 5) * 9], [i * 9 + (i % 3) * 3 - 3, 104 + (i % 5) * 9]], 1.5, i % 3 ? '#8a7a35' : '#a8903f');
    const x = 118, y = 78 + Math.sin(this.t * 1.6) * 1.2 - a * 10, k = this.end && !this.end.ok ? Math.sin(this.t * 40) * 4 : 0; const col = '#b5713a', d = '#7f4a22';
    // a chital doe: neck, spots, the head turned to him when she listens
    blob(c, [[-14, 172], [-10, 120], [40, 104], [90, 112], [170, 116], [220, 172]], col); for (let i = 0; i < 22; i++) disc(c, 14 + ((i * 43) % 180), 124 + ((i * 17) % 34), 2.4, 'rgba(255,240,214,0.85)');
    limb(c, 70, 130, x + k, y + 16, 26, 12, lg(c, 40, 0, 130, 0, d, col)); limb(c, 84, 138, x + 8 + k, y + 22, 12, 5, 'rgba(250,230,200,0.75)');
    const ear = lerp(0.95, 0.15, a); for (const s of [-1, 1]) { c.save(); c.translate(x + k + s * 9, y - 6); c.rotate(s * ear); blob(c, [[-5, 0], [-7, -16], [0, -28], [7, -16], [5, 0]], d, '#3a1f0c', 1); blob(c, [[-2.6, -3], [-3.6, -15], [0, -22], [3.6, -15], [2.6, -3]], '#e2b592'); c.restore(); }
    blob(c, [[x + k - 13, y - 9], [x + k + 13, y - 9], [x + k + 13, y + 8], [x + k + 7, y + 27], [x + k - 7, y + 27], [x + k - 13, y + 8]], col, 'rgba(58,31,12,0.7)', 1); oval(c, x + k, y + 25, 6, 4, 0, '#1b100a'); for (const s of [-1, 1]) { oval(c, x + k + s * 9, y + 3, 3.4, lerp(1.6, 4, a), s * 0.2, '#160c06'); disc(c, x + k + s * 9 - 0.8, y + 1.6, 1, 'rgba(255,245,225,0.9)'); }
    // the net's straps over her side
    line(c, [[150, 116], [214, 92], [300, 98], [420, 88]], 2.4, 'rgba(230,214,176,0.5)'); line(c, [[176, 160], [250, 90]], 2, 'rgba(230,214,176,0.4)'); this.strap(c, 214, 104, 170, q, jig, '#8a5c33'); this.hands(c, 299 + jig, 104);
  }
  horse(c, a, q, jig) {
    land(c, 116, { sun: 330 }); blob(c, [[-30, 172], [-20, 96], [50, 88], [120, 170]], '#5a3a22'); horse(c, 118, 84 - a * 6, 0.94, { up: 0.12 + a * 0.88, ear: a, face: 1, col: '#6f5a4a', dark: '#40322a' }); line(c, [[190, 60], [440, 72]], 13, '#2c1a0c'); line(c, [[190, 58], [440, 70]], 9, '#8a5a2e'); line(c, [[236, 52], [246, 68]], 3, '#120a05'); line(c, [[246, 50], [240, 70]], 2, '#120a05');
    this.strap(c, 214, 108, 176, q, 0); this.hands(c, 300 + jig * 1.6, 104, true);
  }
  hands(c, x, y, knife) {
    if (knife) { shape(c, [[x - 4, y + 18], [x - 15, y - 4], [x - 9, y - 12], [x + 6, y + 14]], lg(c, x - 14, 0, x + 6, 0, '#f3f0ea', '#8d8780'), '#201812', 1); line(c, [[x, y + 14], [x + 16, y + 34]], 6, '#5d3a1b'); arm(c, 372, 178, x + 20, y + 32, 13, 8.5); fist(c, x + 16, y + 30, 1.8, 0.7); arm(c, 460, 70, x + 48, y + 2, 13, 8.5); fist(c, x + 44, y + 2, 1.8, 3.3); }
    else { arm(c, 372, 182, x + 14, y + 16, 13, 8.5); fist(c, x + 11, y + 13, 1.8, -2.4); arm(c, 462, 96, x + 36, y + 4, 13, 8.5); fist(c, x + 32, y + 3, 1.8, 3.2); }
  }
  rope(c, a, q, jig) {
    land(c, 112, { night: true }); c.fillStyle = rg(c, 410, 112, 130, 'rgba(255,150,60,0.45)', 'rgba(255,150,60,0)'); c.fillRect(0, 0, W, H); for (let i = 0; i < 5; i++) { const h = 13 + 7 * Math.sin(this.t * 8 + i * 2); shape(c, [[404 + i * 5, 118], [408 + i * 5 + Math.sin(this.t * 6 + i) * 2, 118 - h], [412 + i * 5, 118]], i % 2 ? '#ffb347' : '#ff7a1e'); }
    // the guard by the fire: his back, then his face
    const f = a > 0.6 ? -1 : 1, gx = 330; man(c, { face: f, hip: [gx, 84], neck: [gx + f * 2, 48], handF: [gx + f * 16, 78], handB: [gx + 14, 62], footF: [gx + f * 6, 132], footB: [gx - f * 8, 132], elbow: 1 }, { skin: '#9a6a44', dark: '#6d4629', cloth: '#7d3328', clothDark: '#59241c', k: 0.95 }); line(c, [[gx + 15, 134], [gx + 14, 14]], 3, '#6b431f'); shape(c, [[gx + 14, 0], [gx + 19, 16], [gx + 9, 16]], '#cfc7ba', '#201812', 0.8);
    if (a > 0.8) { c.fillStyle = 'rgba(200,85,61,0.12)'; shape(c, [[gx - 8, 40], [120, 60], [120, 150]], c.fillStyle); }
    // his own hands on the rim, the rope that loosens
    wheel(c, 96, 78, 88, 0.1); for (let i = 0; i < 5; i++) { const o = q * (i % 2 ? 10 : -8); c.beginPath(); c.ellipse(136 + i * 7 + o * 0.6, 104 + Math.abs(o) * 0.5, 7 + q * 5, 21 + q * 4, 0.5, 0, 7); c.strokeStyle = '#3a2310'; c.lineWidth = 7; c.stroke(); c.strokeStyle = i % 2 ? '#c9a468' : '#e0be82'; c.lineWidth = 4.4; c.stroke(); }
    arm(c, 262, 186, 160 + jig, 112, 13, 9); fist(c, 156 + jig, 108, 2, 3.7); arm(c, 170, 190, 128 - jig, 122, 13, 9); fist(c, 126 - jig, 117, 2, -1.9);
  }
}
void CREAM;
