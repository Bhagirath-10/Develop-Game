// Hold and let go at the right strain: a wheel onto its axle, a wheel out of the mud, a weight off a man's leg, the
// bellows under the iron.  v is the strain 0..1; the gold band is where to let go.
import { W, H, GOLD, CREAM, clamp, lerp, ease, mixC, lg, rg, disc, oval, line, shape, blob, limb, land, wheel, fist, arm, gauge, puff, wood, joint } from './art.js';

export class Heave {
  constructor(G, part) {
    this.G = G; this.part = part; this.s = part.scene; const D = G.D;
    this.half = [0.13, 0.13, 0.105, 0.085, 0.07][Math.round(clamp(D, 0, 4))]; this.at = 0.6 + G.rnd() * 0.18; this.rate = 0.46 + 0.05 * D;
    this.v = 0; this.held = false; this.done = null; this.t = 0; this.shake = 0;
    this.need = G.single ? 2 : 1; this.good = 0; this.bad = 0;          // a game of one round: two good heaves out of three
    this.wait = part.call ? 0.9 + G.rnd() * 1.2 : 0;
  }
  get hint() { return this.part.call ? 'h_heave_call' : 'h_heave_' + this.s; }
  buttons() { return [{ k: 'hold', label: 'hold', hold: true }]; }
  get called() { return !this.part.call || this.wait <= 0; }
  // the strain grows fast, then slower; past the top the grip slips by itself
  step(dt) {
    this.t += dt; this.shake = Math.max(0, this.shake - dt * 3);
    if (this.done) { this.done.t += dt; if (!this.done.ok) this.v = Math.max(0, this.v - dt * 1.8); else if (this.s === 'mud' || this.s === 'leg') this.v = Math.min(1, this.v + dt * 0.5); if (this.done.again && this.done.t > 0.75) { this.v = 0; this.done = null; if (this.part.call) this.wait = 0.8 + this.G.rnd() * 1.3; } return; }
    if (this.part.call && this.wait > 0 && !this.held) { this.wait -= dt; if (this.wait <= 0) this.G.snd('shout_halt', { gain: 0.6, rate: 1.1 }); }
    if (this.held) { this.v += this.rate * dt * (1.15 - 0.35 * this.v); if (this.v >= 1) this.end(false, 'hard'); }
    else this.v = Math.max(0, this.v - dt * 1.4);
  }
  down() { if (this.done) return; if (!this.called) { this.end(false, 'early'); return; } this.held = true; this.G.snd(this.s === 'iron' ? 'winnow' : 'step_dirt', { gain: 0.5 }); }
  up(lag) {
    if (this.done || !this.held) return; this.held = false; const v = this.v + this.rate * lag * 0.85;
    if (v < 0.18) return;                                              // a touch, not a heave
    const d = v - this.at; this.v = v; this.end(Math.abs(d) <= this.half, d < 0 ? 'soft' : 'hard');
  }
  end(ok, why) {
    this.held = false; this.shake = ok ? 0.4 : 1; if (ok) this.good++; else this.bad++;
    const key = why === 'early' ? 'heave_early' : (this.s === 'fit' ? 'fit_' : this.s === 'iron' ? 'iron_' : 'heave_') + (ok ? 'ok' : why);
    this.G.snd(ok ? (this.s === 'iron' ? 'fire' : 'hit_wood') : this.s === 'iron' ? 'winnow' : 'hit_ground', { gain: 0.7 });
    const last = this.need === 1 || this.good >= this.need || this.bad >= this.need; this.done = { ok, t: 0, again: !last };
    if (last) this.G.over(ok, key); else this.G.say(key, ok);
  }
  bot(bad) {
    if (this.done) return;
    if (!this.held) { if (bad && !this.called) this.G.down(0); else if (this.called) this.G.down(0); return; }
    if (this.v >= (bad ? 0.25 : this.at)) this.G.up(0);
  }
  draw(c) { this[this.s](c); }
  band() { return [this.at - this.half, this.at + this.half]; }

  // ---- the wheel must meet the axle: the axle's end shows through the open hub
  fit(c) {
    const v = this.v, on = this.done && this.done.ok ? ease(this.done.t * 4) : 0; const jig = this.held ? Math.sin(this.t * 40) * v * 1.2 : 0;
    land(c, 118, { night: this.part.night });
    // the cart's side and the axle stub
    c.fillStyle = wood(c, 0, 20, 0, 66); c.fillRect(190, 26, 250, 26); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(190, 48, 250, 4); for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(30,16,6,0.5)'; c.fillRect(200 + i * 42, 26, 1.5, 26); }
    line(c, [[190, 27], [440, 27]], 1.6, 'rgba(217,164,65,0.6)', 'butt');
    const ax = 232, ay = 74, r = 60; shape(c, [[ax - 8, 52], [ax + 60, 52], [ax + 44, ay + 9], [ax - 4, ay + 9]], '#4a2d14', '#23140a', 1);
    // behind the wheel: stones that hold the cart up
    blob(c, [[330, 118], [336, 60], [362, 52], [392, 60], [398, 120], [362, 128]], '#6f6152', '#2b2119', 1); line(c, [[336, 88], [394, 90]], 1.2, 'rgba(30,20,12,0.6)');
    const yOf = (k) => ay + (this.at - k) * 118; const x = lerp(170 + jig, ax, on), y = on ? lerp(yOf(v), ay, on) : yOf(v);
    oval(c, 176, 146, 60, 6, 0, 'rgba(0,0,0,0.35)');
    wheel(c, x, y, r, 0.2 + v * 0.3, { hole: true });
    // the axle's end: gold when the hub is over it
    const near = Math.abs(v - this.at) <= this.half; const ex = lerp(205, ax, on);
    c.save(); if (near || on) { c.shadowColor = '#ffd873'; c.shadowBlur = 14; } limb(c, ax + 6, ay, ex, ay, 6.5, 6.5, lg(c, 0, ay - 7, 0, ay + 7, '#c79255', '#6b431f')); disc(c, ex, ay, 6.6, near || on ? '#ffd873' : GOLD); disc(c, ex, ay, 3, '#5d3a1b'); c.restore();
    line(c, [[60, ay], [x - 18, ay]], 1, near ? '#ffd873' : 'rgba(217,164,65,0.45)', 'butt'); line(c, [[x - 12, y], [x + 12, y]], 0.1, GOLD);
    shape(c, [[56, ay], [46, ay - 6], [46, ay + 6]], near ? '#ffd873' : GOLD); shape(c, [[92, y], [80, y - 6], [80, y + 6]], CREAM, '#17100a', 1);
    // his hands on the rim
    if (!on || on < 1) { arm(c, 60, 176, x - r * 0.72, y + r * 0.66, 11, 7); fist(c, x - r * 0.72, y + r * 0.66, 1.5, -0.8); arm(c, 260, 186, x + r * 0.6, y + r * 0.74, 11, 7); fist(c, x + r * 0.6, y + r * 0.74, 1.5, -2.2); }
    if (this.done && this.done.ok) puff(c, ax, ay, this.done.t, 20);
  }
  // ---- a cart's wheel in the mud, a pole under it over a stone
  mud(c) {
    const v = this.v, out = ease(v) * 34, jig = this.held ? Math.sin(this.t * 38) * v * 1.3 : 0;
    land(c, 100);
    c.fillStyle = wood(c, 0, 10, 0, 50); c.save(); c.translate(0, -out * 0.55); shape(c, [[0, 22], [196, 26], [196, 46], [0, 44]], c.fillStyle, '#23140a', 1); for (let i = 0; i < 5; i++) { c.fillStyle = 'rgba(30,16,6,0.5)'; c.fillRect(14 + i * 40, 23, 1.5, 22); } line(c, [[0, 23], [196, 27]], 1.4, 'rgba(217,164,65,0.55)', 'butt');
    [[20, 12], [58, 8], [104, 9], [150, 13]].forEach(([x, y], i) => blob(c, [[x - 22, 26], [x - 20, y], [x, y - 7], [x + 20, y], [x + 22, 26]], i % 2 ? '#a98957' : '#c1a06a', 'rgba(50,30,12,0.6)', 1)); c.restore();
    const wx = 122 + jig, wy = 92 - out; wheel(c, wx, wy, 52, 0.15 - v * 0.35);
    // the mud over its foot
    c.fillStyle = lg(c, 0, 108, 0, 160, '#6a4a2b', '#38230f'); c.beginPath(); c.moveTo(0, 126); c.quadraticCurveTo(40, 112, 74, 122); c.quadraticCurveTo(122, 138 - out * 0.2, 172, 121); c.quadraticCurveTo(230, 112, 440, 120); c.lineTo(440, 160); c.lineTo(0, 160); c.fill();
    oval(c, 122, 128, 44, 6, 0, 'rgba(24,12,4,0.55)'); line(c, [[84, 128], [100, 126]], 1.4, 'rgba(230,190,130,0.35)'); if (v > 0.45) for (let i = 0; i < 4; i++) disc(c, wx - 28 + i * 17, 124 - out * 0.3 + ((this.t * 60 + i * 9) % 22), 1.8, '#4b301a');
    // the pole on its stone
    const a = lerp(-0.34, -0.02, v), sx = 206, sy = 112, p0 = [sx - Math.cos(a) * 76, sy - 4 + Math.sin(-a) * -76 * -1 + 0], p1 = [sx + Math.cos(a) * 176, sy - 4 + Math.sin(a) * 176];
    blob(c, [[186, 130], [190, 110], [208, 105], [226, 112], [230, 130]], '#857361', '#2b2119', 1);
    line(c, [[p0[0], sy - 4 - Math.sin(a) * 76], p1], 9, '#3a2310'); line(c, [[p0[0], sy - 6 - Math.sin(a) * 76], [p1[0], p1[1] - 2]], 5, '#a06a38');
    const hx = p1[0] - 14, hy = p1[1] - 1; arm(c, 448, 26 + v * 30, hx, hy, 12, 7.5); fist(c, hx, hy, 1.55, -0.4); arm(c, 460, 96, hx - 30, hy + 5, 12, 7.5); fist(c, hx - 30, hy + 4, 1.55, -0.5);
    if (this.part.call) this.driver(c);
    const [lo, hi] = this.band(); gauge(c, 262, 18, 74, v, lo, hi);
    if (this.done && this.done.ok) puff(c, 122, 124, this.done.t, 26, '120,86,50');
  }
  // the young driver who calls the horses: his mouth, and the call itself as rays
  driver(c) {
    const on = this.called && this.wait > -9 && !this.done; const x = 226, y = 40; limb(c, x, y + 26, x, y + 8, 12, 6, '#d9c8a2'); oval(c, x, y, 9, 10.5, 0, '#a8713f'); c.beginPath(); c.arc(x, y - 2, 9.6, Math.PI * 0.95, Math.PI * 2.05); c.fillStyle = '#1d130c'; c.fill(); disc(c, x - 3.4, y, 1.1, '#120a05'); disc(c, x + 3.4, y, 1.1, '#120a05');
    oval(c, x, y + 5.4, 2.4, on ? 3.2 : 0.8, 0, '#3a130c'); if (on) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) line(c, [[x + s * 15, y + (i - 1) * 7], [x + s * (23 + (i === 1 ? 4 : 0)), y + (i - 1) * 11]], 2.4, '#ffd873');
  }
  // ---- a man lies with his leg under a wheel (or an axle at night by the river)
  leg(c) {
    const v = this.v, up = ease(v) * 30, jig = this.held ? Math.sin(this.t * 38) * v * 1.2 : 0, free = this.done && this.done.ok ? ease(this.done.t * 1.8) : 0; const night = this.part.night;
    land(c, 104, { night, sun: 60 }); oval(c, 170, 146, 120, 8, 0, 'rgba(0,0,0,0.35)');
    // the man: he sits back on his hands
    const k = 1.25, mx = 262 + free * 34, my = 134, sk = '#a8713f'; const tail = [mx - 78, my + 6];
    limb(c, mx - 2, my, mx - 44, my - 4 - (1 - free) * 2, 10, 7, '#cdbb92'); limb(c, mx - 44, my - 4, tail[0], tail[1], 6.5, 4, sk); oval(c, tail[0] - 3, tail[1] - 4, 3.6, 8, 0.2, sk);
    const kn = joint(mx, my - 2, mx - 40, my + 8, 32, 30, 1); limb(c, mx, my - 2, kn[0], kn[1], 10, 7, '#e6d6b4'); limb(c, kn[0], kn[1], mx - 40, my + 8, 6.5, 4.4, sk); oval(c, mx - 45, my + 9, 8, 3.2, 0, sk);
    limb(c, mx + 2, my - 4, mx + 30, my - 44, 11, 12, sk); oval(c, mx + 2, my - 2, 13, 10, 0, '#e6d6b4'); limb(c, mx + 32, my - 42, mx + 50, my - 14, 5.5, 4.5, sk); limb(c, mx + 50, my - 14, mx + 44, my + 8, 4.5, 3.4, sk); oval(c, mx + 34, my - 62, 8.6, 10, 0.2, sk); c.beginPath(); c.ellipse(mx + 36, my - 65, 9.4, 9, 0.2, Math.PI * 0.8, Math.PI * 2.1); c.fillStyle = '#1d130c'; c.fill(); disc(c, mx + 30, my - 62, 1.1, '#120a05'); oval(c, mx + 28.6, my - 56, 1.6, free ? 0.7 : 2.2, 0, '#3a130c');
    void k;
    // the weight
    if (this.part.axle) {
      const y0 = 128 - up, y1 = 122 - up * 0.45; line(c, [[60 + jig, y0], [330, y1 - 0]], 17, '#2c1a0c'); line(c, [[60 + jig, y0 - 2], [330, y1 - 2]], 12, '#7d5128'); line(c, [[60, y0 - 6], [330, y1 - 6]], 2, 'rgba(255,214,140,0.35)'); wheel(c, 340, 108 - up * 0.3, 40, 0.3); disc(c, 60 + jig, y0, 9.4, GOLD); disc(c, 60 + jig, y0, 6, '#4b2d13');
      arm(c, 10, 40, 82 + jig, y0 - 6, 12, 7.5); fist(c, 84 + jig, y0 - 4, 1.6, 1.2); arm(c, 96, 26, 122 + jig, y0 - 8, 12, 7.5); fist(c, 124 + jig, y0 - 6, 1.6, 1.4);
    } else {
      c.save(); c.translate(150 + jig, 126 - up); c.rotate(-0.1 - v * 0.12); c.scale(1, 0.42); wheel(c, 0, 0, 78, 0.2); c.restore();
      arm(c, 6, 30, 82 + jig, 112 - up, 12, 7.5); fist(c, 84 + jig, 112 - up, 1.6, 1.1); arm(c, 110, 14, 132 + jig, 96 - up, 12, 7.5); fist(c, 133 + jig, 97 - up, 1.6, 1.4);
    }
    const [lo, hi] = this.band(); gauge(c, 404, 26, 104, v, lo, hi, { side: -1 }); if (this.done && this.done.ok) puff(c, 210, 140, this.done.t, 22);
  }
  // ---- arrowheads in the coals, the skin bellows
  iron(c) {
    const v = this.v, glow = clamp(v * 1.05); c.fillStyle = lg(c, 0, 0, 0, H, '#1a110b', '#2c1a10'); c.fillRect(0, 0, W, H); c.fillStyle = rg(c, 230, 104, 190, `rgba(255,${120 + glow * 60 | 0},40,${0.18 + glow * 0.45})`, 'rgba(255,120,30,0)'); c.fillRect(0, 0, W, H);
    // the hearth of clay
    blob(c, [[120, 156], [132, 116], [170, 106], [300, 106], [332, 116], [344, 156], [230, 170]], '#5a3c26', '#1c1009', 1.5); oval(c, 232, 116, 92, 13, 0, '#120a06');
    for (let i = 0; i < 30; i++) { const x = 150 + ((i * 47) % 164), y = 110 + ((i * 29) % 13), f = 0.5 + 0.5 * Math.sin(this.t * 5 + i * 2.1); blob(c, [[x - 7, y + 3], [x - 5, y - 4], [x + 4, y - 5], [x + 7, y + 2], [x, y + 6]], mixC('#3a1a10', i % 3 ? '#ff7a1e' : '#ffb347', glow * 0.8 + f * 0.2), 'rgba(20,8,4,0.5)', 0.6); }
    const hot = v < 0.35 ? mixC('#4a4440', '#8f2a14', v / 0.35) : v < this.at + this.half ? mixC('#8f2a14', '#ff9a2e', (v - 0.35) / (this.at - 0.35)) : mixC('#ff9a2e', '#ffffff', (v - this.at - this.half) / 0.2);
    for (let i = 0; i < 4; i++) { const x = 176 + i * 38; c.save(); c.translate(x, 108); c.rotate(-0.25 + i * 0.12); if (glow > 0.4) { c.shadowColor = '#ff9a2e'; c.shadowBlur = 14 * glow; } shape(c, [[0, -34], [7.5, -10], [2.6, -6], [2.6, 8], [-2.6, 8], [-2.6, -6], [-7.5, -10]], hot, '#2a0f06', 1); c.restore(); }
    // flames grow with the breath
    for (let i = 0; i < 9; i++) { const x = 158 + i * 18, h = (8 + 26 * glow) * (0.6 + 0.4 * Math.sin(this.t * 9 + i * 1.7)); c.beginPath(); c.moveTo(x - 6, 112); c.quadraticCurveTo(x - 4, 112 - h * 0.6, x + Math.sin(this.t * 7 + i) * 3, 112 - h); c.quadraticCurveTo(x + 5, 112 - h * 0.5, x + 6, 112); c.fillStyle = `rgba(255,${150 + (i % 3) * 30},60,${0.25 + 0.35 * glow})`; c.fill(); }
    // the bellows: a goat skin, pressed flat while he holds
    const sq = this.held ? 0.55 + 0.25 * Math.sin(this.t * 7) : 1; limb(c, 128, 130, 78, 128, 3.4, 6, '#2c1a0c'); blob(c, [[84, 134], [70, 128 - 30 * sq], [38, 120 - 34 * sq], [8, 128 - 26 * sq], [2, 140], [40, 148]], '#6b4527', '#1c1009', 1.4); line(c, [[20, 132 - 20 * sq], [66, 130 - 22 * sq]], 1.2, 'rgba(20,10,4,0.6)'); const y = 122 - 34 * sq; arm(c, 6, 20, 40, y - 2, 11, 7.5); fist(c, 42, y, 1.7, 1.4);
    if (this.held) for (let i = 0; i < 3; i++) { const q = (this.t * 2.4 + i / 3) % 1; line(c, [[132 + q * 40, 128 - i * 4], [142 + q * 40, 127 - i * 4]], 1.6, `rgba(255,220,160,${0.5 * (1 - q)})`); }
    const [lo, hi] = this.band(); gauge(c, 392, 20, 112, v, lo, hi, { side: -1 });
    if (this.done && !this.done.ok && this.done.t < 1) for (let i = 0; i < 5; i++) disc(c, 180 + i * 26, 84 - this.done.t * 50 - i * 5, 9 + this.done.t * 14, `rgba(120,110,105,${0.35 * (1 - this.done.t)})`);
  }
}
