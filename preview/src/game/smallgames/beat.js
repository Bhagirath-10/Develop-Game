// Blows in a rhythm: a ring closes on the head of the pin at every beat; strike as it closes.  Four beats a pin, three of
// them must sit.  A strike counts for the nearest beat; a second one in the same beat does nothing.
import { W, H, GOLD, CREAM, clamp, lerp, ease, mixC, lg, rg, disc, oval, line, shape, blob, limb, land, fist, arm, sparks, wood } from './art.js';

export class Beat {
  static waits = true;
  constructor(G, part) {
    this.G = G; this.part = part; this.s = part.scene; const D = clamp(Math.round(G.D), 0, 4);
    this.n = this.s === 'iron' ? 3 : 4; this.need = this.n - 1 - (D <= 1 && this.n > 3 ? 1 : 0); this.T = [0.95, 0.92, 0.82, 0.74, 0.66][D]; this.win = [0.24, 0.22, 0.19, 0.165, 0.15][D];
    this.t = -this.T * 1.15; this.hits = Array(this.n).fill(null); this.tick = -1; this.sunk = 0; this.goal = 0; this.last = null; this.end = null;
  }
  get hint() { return this.s === 'iron' ? 'h_beat_iron' : 'h_beat'; }
  buttons() { return [{ k: 'hit', label: 'hit', tap: true }]; }
  beatAt(i) { return i * this.T; }
  step(dt) {
    this.t += dt; if (this.last) this.last.t += dt; this.sunk += (this.goal - this.sunk) * Math.min(1, dt * 22);
    if (this.end) { this.end.t += dt; return; }
    const i = Math.floor(this.t / this.T + 0.5);
    if (this.t >= -this.T && Math.floor(this.t / this.T) > this.tick) { this.tick = Math.floor(this.t / this.T); if (this.tick < this.n) this.G.snd('tabla_ti', { gain: 0.35 }); }
    for (let k = 0; k < Math.min(i, this.n); k++) if (this.hits[k] === null && this.t > this.beatAt(k) + this.win) { this.hits[k] = false; }
    if (this.hits.every((x) => x !== null)) this.finish();
  }
  finish() { const ok = this.hits.filter(Boolean).length >= this.need; this.end = { ok, t: 0 }; const m = this.s === 'iron' ? 'beat_iron_' : 'beat_'; this.G.over(ok, m + (ok ? 'ok' : 'bad')); }
  down(lag) {
    if (this.end) return; const t = this.t + lag, k = Math.floor(t / this.T + 0.5); if (k < 0 || k >= this.n || this.hits[k] !== null) return;
    const ok = Math.abs(t - this.beatAt(k)) <= this.win; this.hits[k] = ok; this.last = { ok, t: 0 };
    if (ok) this.goal += 1 / this.n; this.G.snd(ok ? (this.s === 'iron' ? 'cattle_bell' : 'hit_wood') : 'hit_ground', { gain: ok ? 0.8 : 0.45, rate: this.s === 'iron' && ok ? 1.7 : 1 });
  }
  up() {}
  bot(bad) { if (this.end) return; const k = Math.floor(this.t / this.T + 0.5); if (k < 0 || k >= this.n || this.hits[k] !== null) return; const d = this.t - this.beatAt(k); if (bad ? d < -this.win && d > -this.T / 2 + 0.02 : d >= -0.02) { this.G.down(0); this.G.up(0); } }
  draw(c) {
    const a = this.last ? this.last.t : 9; const swing = a < 0.16 ? ease(a / 0.05) : a < 0.5 ? 1 - ease((a - 0.16) / 0.3) : 0;       // the hammer falls, then is lifted
    const head = this.s === 'iron' ? this.iron(c, swing) : this.pin(c, swing);
    // the ring of the next beat
    if (!this.end) {
      const k = this.hits.findIndex((x, i) => x === null && this.t < this.beatAt(i) + this.win); if (k >= 0) { const left = (this.beatAt(k) - this.t) / this.T; const near = Math.abs(left * this.T) <= this.win; if (left < 1.15) { const r = 13 + Math.max(0, left) * 46; c.beginPath(); c.arc(head[0], head[1], r, 0, 7); c.lineWidth = near ? 5 : 3; c.strokeStyle = near ? '#ffd873' : 'rgba(241,227,196,0.85)'; c.stroke(); } }
    }
    c.beginPath(); c.arc(head[0], head[1], 13, 0, 7); c.lineWidth = 2; c.strokeStyle = GOLD; c.stroke();
    if (this.last && this.last.ok && this.last.t < 0.45) sparks(c, head[0], head[1], this.last.t, 9, this.s === 'iron' ? '#ffb347' : '#ffe2a0');
    // the beats of this pin
    this.hits.forEach((h, i) => { const x = W - 28 - (this.n - 1 - i) * 18; disc(c, x, 18, 5.5, 'rgba(10,6,3,0.6)'); disc(c, x, 18, 4.2, h === true ? '#ffd873' : h === false ? '#c8553d' : 'rgba(241,227,196,0.25)'); });
  }
  mallet(c, x, y, swing, iron) {
    // the hand comes in from the right; the head of the hammer is over (x, y) when it falls
    c.save(); c.translate(x + 118, y + 6); c.rotate(lerp(0.62, 0, swing)); arm(c, 130, -46, 6, 0, 13, 8); line(c, [[14, 1], [-112, -6]], 7, '#3a2310'); line(c, [[14, 0], [-112, -8]], 3.5, '#a06a38'); fist(c, 2, 0, 1.75, 3.1);
    c.fillStyle = iron ? lg(c, -132, 0, -98, 0, '#8d8780', '#5b5650', '#37322d') : wood(c, -134, 0, -96, 0); c.beginPath(); c.roundRect(-134, -36, 38, 32, 5); c.fill(); c.strokeStyle = '#1b0f06'; c.lineWidth = 1.2; c.stroke(); if (!iron) { line(c, [[-134, -29], [-96, -29]], 2, GOLD, 'butt'); line(c, [[-134, -11], [-96, -11]], 2, GOLD, 'butt'); } c.restore();
  }
  // ---- the hub from the side: the pin goes down through the axle's end and holds the wheel (or the yoke on its pole)
  pin(c, swing) {
    land(c, 126); const yoke = this.s === 'yoke', x = 206, top = 92 - 0, y = lerp(36, 74, clamp(this.sunk));
    oval(c, 200, 148, 130, 7, 0, 'rgba(0,0,0,0.35)');
    if (yoke) { // the yoke lies across the pole's end
      line(c, [[-10, 122], [330, 112]], 27, '#2c1a0c'); line(c, [[-10, 119], [330, 109]], 21, '#7d5128'); line(c, [[-10, 111], [330, 102]], 2, 'rgba(255,214,140,0.35)');
      c.fillStyle = wood(c, 160, 0, 252, 0); c.beginPath(); c.roundRect(160, 82, 92, 56, 20); c.fill(); c.strokeStyle = '#1f1208'; c.lineWidth = 1.4; c.stroke(); for (const q of [172, 240]) line(c, [[q, 84], [q, 136]], 3, GOLD, 'butt');
    } else { // the wheel cut through its middle: rim above and below, the nave round the axle
      limb(c, -10, 112, 240, 112, 14.5, 14.5, '#1f1208'); limb(c, -10, 112, 240, 112, 13, 13, lg(c, 0, 98, 0, 126, '#dba769', '#8f5d2f', '#4a2d15')); c.fillStyle = wood(c, 96, 0, 190, 0); c.beginPath(); c.roundRect(104, 82, 76, 60, 15); c.fill(); c.strokeStyle = '#1f1208'; c.lineWidth = 1.4; c.stroke(); for (const q of [112, 172]) line(c, [[q, 84], [q, 140]], 3.4, GOLD, 'butt');
      shape(c, [[132, 84], [136, -4], [150, -4], [154, 84]], '#8a5a2e', '#2a180a', 1); shape(c, [[132, 140], [136, 164], [150, 164], [154, 140]], '#8a5a2e', '#2a180a', 1); disc(c, 243, 112, 9.6, '#a06a38'); disc(c, 243, 112, 5, '#5d3a1b');
    }
    // the pin: its shaft goes into the slot
    c.fillStyle = '#140b05'; c.beginPath(); c.ellipse(x, yoke ? 84 : 100, 8.5, 3, 0, 0, 7); c.fill();
    const bot = yoke ? 84 : 100; c.save(); c.beginPath(); c.rect(x - 20, 0, 40, bot); c.clip(); shape(c, [[x - 5.5, y], [x + 5.5, y], [x + 4, y + 80], [x - 4, y + 80]], lg(c, x - 6, 0, x + 6, 0, '#d8b06a', '#8f6426', '#5e3f14'), '#2a180a', 1); c.restore();
    c.beginPath(); c.roundRect(x - 12, y - 8, 24, 10, 3); c.fillStyle = lg(c, x - 12, 0, x + 12, 0, '#ffe0a0', '#c48a34', '#7e551c'); c.fill(); c.strokeStyle = '#2a180a'; c.stroke();
    if (this.end && this.end.ok) { const g = clamp(1 - this.end.t); c.save(); c.shadowColor = '#ffd873'; c.shadowBlur = 24 * g; disc(c, x, y - 3, 4, `rgba(255,224,150,${g})`); c.restore(); }
    void top; this.mallet(c, x, y - 4, swing, false); return [x, y - 4];
  }
  iron(c, swing) {
    c.fillStyle = lg(c, 0, 0, 0, H, '#1a110b', '#33200f'); c.fillRect(0, 0, W, H); c.fillStyle = rg(c, 30, 120, 170, 'rgba(255,130,40,0.4)', 'rgba(255,130,40,0)'); c.fillRect(0, 0, W, H);
    const x = 196, y = 88; blob(c, [[96, 160], [104, 108], [130, 96], [280, 96], [304, 110], [312, 160]], '#6c6259', '#1c140e', 1.6); line(c, [[118, 101], [292, 101]], 2, 'rgba(255,190,110,0.45)'); oval(c, x, 97, 56, 5, 0, 'rgba(255,140,50,0.35)');
    const k = clamp(this.sunk); c.save(); c.translate(x, y + 4); c.shadowColor = '#ff8a2a'; c.shadowBlur = 18; const w = lerp(6, 14, k), l = lerp(26, 38, k); shape(c, [[-l - 10, 0], [-l * 0.2, -w], [l * 0.55, -3.4], [l + 16, -3.4], [l + 16, 3.4], [l * 0.55, 3.4], [-l * 0.2, w * 0.7]], mixC('#ffb347', '#d2481c', this.t / 6), '#4a1606', 1.2); c.restore();
    line(c, [[x + 46, y + 4], [x + 120, y + 26], [x + 150, 170]], 5, '#3f3a35'); line(c, [[x + 46, y + 8], [x + 112, y + 34], [x + 138, 172]], 4, '#59534c');
    // the heads already made lie on the stone's edge
    for (let i = 0; i < Math.min(6, this.G.mg.wins * 2 + 1); i++) shape(c, [[34 + i * 13, 146], [39 + i * 13, 128], [44 + i * 13, 146], [39 + i * 13, 142]], '#8f8880', '#1b120b', 0.8);
    this.mallet(c, x - 6, y - 4, swing, true); return [x - 6, y - 2];
  }
}
void CREAM;
