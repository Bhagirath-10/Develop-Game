// The dice of the hall: nuts of the vibhitaka tree.  A handful is counted off by fours; none left wins (krita), one left
// loses (kali), as Krita says in the mission.  Dice: three handfuls lie on the board, take the one that comes out in fours
// before the other man does.  A cheat slips a nut in while it is counted: call him.  Hands: follow the nut from hand to hand.
import { W, H, GOLD, CREAM, clamp, lerp, ease, lg, rg, disc, oval, line, shape, blob, fist, arm, limb } from './art.js';

function nut(c, x, y, r, a = 0, o = {}) { c.save(); c.translate(x, y); c.rotate(a); oval(c, 1.4, 2.4, r, r * 0.78, 0, 'rgba(0,0,0,0.4)'); oval(c, 0, 0, r, r * 0.8, 0, rg(c, -r * 0.3, -r * 0.3, r * 1.3, o.hot ? '#ffe2a0' : '#d9b27a', o.hot ? '#d99b2e' : '#9a6b38', '#523416')); line(c, [[-r * 0.7, -r * 0.1], [0, r * 0.12], [r * 0.7, -r * 0.1]], 0.9, 'rgba(50,28,10,0.6)'); oval(c, -r * 0.3, -r * 0.36, r * 0.26, r * 0.14, -0.4, 'rgba(255,244,214,0.6)'); c.restore(); }
function board(c) { c.fillStyle = lg(c, 0, 0, 0, H, '#251a12', '#3b2716'); c.fillRect(0, 0, W, H); c.fillStyle = rg(c, 220, 60, 240, 'rgba(255,190,100,0.28)', 'rgba(255,190,100,0)'); c.fillRect(0, 0, W, H); c.beginPath(); c.roundRect(28, 12, 384, 138, 10); c.fillStyle = lg(c, 0, 12, 0, 150, '#7a5230', '#5b3a1f'); c.fill(); c.strokeStyle = GOLD; c.lineWidth = 1.4; c.stroke(); c.beginPath(); c.roundRect(34, 18, 372, 126, 7); c.strokeStyle = 'rgba(217,164,65,0.35)'; c.stroke(); for (let i = 0; i < 9; i++) line(c, [[36, 26 + i * 14], [404, 24 + i * 14.4]], 0.7, 'rgba(30,16,6,0.25)'); }

export class Dice {
  static waits = true;
  constructor(G) {
    this.G = G; const D = clamp(Math.round(G.D), 0, 4), r = G.rnd; this.limit = [10, 9.5, 8, 7, 6][D]; this.t = 0; this.taken = null; this.end = null; this.count = null;
    this.cheater = !!G.mg.params.opponent_cheats; const plan = (G.cheats ||= this.cheater ? (r() < 0.5 ? [0, 1, 0, 1, 0] : [0, 1, 1, 0, 1]) : []); this.cheats = this.cheater && !!plan[G.mg.round];
    const good = 4 * (2 + (r() < 0.35 + 0.1 * D ? 1 : 0)); const odd = (n) => (n % 4 ? n : n + 1 + Math.floor(r() * 3)); const b = odd(good - 3 + Math.floor(r() * 3)), d = odd(good + 1 + Math.floor(r() * 3));
    // (params.cannot_win: a throw with Shakuni.  Whichever heap he takes, one nut is left over)
    this.heaps = (G.mg.params.cannot_win ? [good + 1, good - 3, good + 5] : [good, b, d]).map((n) => ({ n, r: r() })).sort((x, y) => x.r - y.r); this.right = Math.max(0, this.heaps.findIndex((h) => h.n === good));
    // the nuts lie nearly in fours for a beginner, in a loose heap for a good player
    this.heaps.forEach((h, k) => { const cx = 98 + k * 122, loose = [0, 0.2, 0.7, 1.1, 1.5][D]; h.nuts = []; const groups = Math.ceil(h.n / 4); for (let i = 0; i < h.n; i++) { const g = Math.floor(i / 4), col = g % 2, row = Math.floor(g / 2), wide = groups === 1 ? 0 : 1; const last = groups % 2 && g === groups - 1; const gx = cx + (last ? 0 : (col ? 25 : -25)) * wide, gy = (groups > 2 ? 52 : 74) + row * 46, a = (i % 4) * Math.PI / 2 + 0.75 + g; h.nuts.push({ x: gx + Math.cos(a) * 9.4 + (r() - 0.5) * 9 * loose, y: gy + Math.sin(a) * 8.8 + (r() - 0.5) * 8 * loose, a: r() * 6, r: 7.4 }); } });
  }
  get hint() { return this.count ? (this.cheater ? 'h_dice_watch' : 'h_dice_count') : 'h_dice'; }
  buttons() { return this.count ? (this.cheater ? [{ k: 'cheat', label: 'cheat' }] : []) : [0, 1, 2].map((k) => ({ k, spot: [98 + k * 122, 80, 112, 122] })); }
  step(dt) {
    this.t += dt; if (this.end) { this.end.t += dt; if (this.count) this.count.t += dt; return; } const C = this.count;
    if (!C) { if (this.t > this.limit) { this.end = { t: 0 }; this.G.over(false, 'dice_slow'); } return; }
    // the count: a four is drawn aside each beat; the cheat's hand comes over the board in the middle of it
    C.t += dt; const g = Math.floor(C.t / C.beat); if (g > C.g && g <= C.fours) { C.g = g; this.G.snd('hit_wood', { gain: 0.45, rate: 1.3 }); }
    if (C.cheatAt && !C.slip && C.t > C.cheatAt + 0.75) { C.slip = true; C.nuts.push({ x: 300, y: 104, a: 1, r: 7.4, hot: true }); this.G.snd('tabla_ti', { gain: 0.35 }); }
    if (C.t > C.fours * C.beat + (C.cheatAt ? 1.5 : 0.7)) { const left = C.nuts.length % 4; this.end = { t: 0 }; if (C.slip) this.G.over(false, 'dice_slipped'); else this.G.over(left === 0, left ? 'dice_' + left : 'dice_ok'); }
  }
  choose(k) {
    if (this.end) return;
    if (k === 'cheat') { const C = this.count; if (!C) return; this.end = { t: 0, caught: true }; const seen = C.cheatAt && C.t > C.cheatAt + 0.1; this.G.snd(seen ? 'gasp' : 'ui_back', { gain: 0.6 }); this.G.over(!!seen, seen ? 'dice_caught' : 'dice_clean'); return; }
    if (this.count || !this.heaps[k]) return; const h = this.heaps[k]; this.taken = k; const fours = Math.floor(h.n / 4), beat = 0.62;
    this.count = { t: -0.35, g: 0, fours, beat, nuts: h.nuts.map((x) => ({ ...x })), cheatAt: this.cheats && k === this.right ? beat * (0.8 + this.G.rnd() * 0.8) : 0, slip: false }; this.G.snd('hit_wood', { gain: 0.6 }); this.G.redo();
  }
  down() {} up() {}
  bot(bad) { if (this.end) return; const C = this.count; if (!C) { if (this.t > 0.4) this.choose(bad ? (this.right + 1) % 3 : this.right); } else if (!bad && C.cheatAt && C.t > C.cheatAt + 0.3) this.choose('cheat'); }
  draw(c) {
    board(c); const C = this.count;
    if (!C) {
      this.heaps.forEach((h, k) => { const x = 98 + k * 122; oval(c, x, 82, 54, 56, 0, 'rgba(30,16,6,0.22)'); const fall = ease(this.t * 3 - k * 0.3); for (const n of h.nuts) nut(c, lerp(x, n.x, fall), lerp(-30, n.y, fall), n.r, n.a * fall); });
      const q = clamp(1 - this.t / this.limit); c.fillStyle = 'rgba(10,6,3,0.6)'; c.fillRect(34, 4, 372, 5); c.fillStyle = q < 0.3 ? '#c8553d' : GOLD; c.fillRect(34, 4, 372 * q, 5);
      // the other man's hand waits at the edge, nearer and nearer
      const near = 1 - q; arm(c, 452, -24, 424 - near * 50, 34 + near * 8, 12, 8, '#8f5b36'); fist(c, 420 - near * 50, 35 + near * 8, 1.7, 2.8, '#8f5b36'); return;
    }
    const t = Math.max(0, C.t), done = (i) => clamp((t - Math.floor(i / 4) * C.beat - 0.12) / 0.34); C.nuts.forEach((n, i) => { const four = i < C.fours * 4 && !n.hot, q = four ? ease(done(i)) : 0, g = Math.floor(i / 4); const sx = 220 + (n.x - (98 + this.taken * 122)) * 1.15, sy = n.y; nut(c, n.hot ? n.x - 40 : lerp(sx, 66 + g * 40 + (i % 2) * 14, q), n.hot ? n.y : lerp(sy, 118 + (i % 4 > 1 ? 13 : 0), q), n.r, n.a, { hot: !four && t > C.fours * C.beat }); });
    for (let g = 0; g < C.fours; g++) if (done(g * 4) >= 1) { c.beginPath(); c.roundRect(56 + g * 40, 107, 34, 34, 5); c.strokeStyle = GOLD; c.lineWidth = 1.4; c.stroke(); }
    // the keeper's hand draws them aside
    const g = Math.min(C.fours, Math.floor(t / C.beat)), w = (t % C.beat) / C.beat; if (g < C.fours) { const hx = lerp(210, 74 + g * 40, ease(w * 1.6)), hy = lerp(70, 118, ease(w * 1.6)); arm(c, hx - 30, -40, hx, hy - 16, 11, 7, '#a8713f'); fist(c, hx, hy - 12, 1.6, 1.5, '#a8713f'); }
    // the other man's hand: it rests, or it comes over the board and opens
    let hx = 408, hy = 40; const cq = C.cheatAt ? (t - C.cheatAt) / 0.75 : 0; if (C.cheatAt && cq > 0) { const q = cq < 1 ? ease(cq) : 1 - ease((cq - 1) * 0.9); hx = lerp(408, 268, q); hy = lerp(40, 96, q); if (cq < 1.05 && cq > 0.3) nut(c, hx - 9, hy + 11, 6.4, 0.4, { hot: true }); } else hx += Math.sin(this.t * 2.1) * 5; arm(c, 460, -20, hx + 12, hy - 8, 12, 8, '#8f5b36'); fist(c, hx, hy - 3, 1.75, 2.7, '#8f5b36');
    if (this.end && this.end.caught && C.cheatAt) { c.beginPath(); c.arc(hx, hy, 24, 0, 7); c.strokeStyle = '#ffd873'; c.lineWidth = 3; c.stroke(); }
  }
}

// ---- the winner's hands: the nut goes from hand to hand to belt; where is it when they stop?
const AT = [[136, 88], [304, 88], [220, 132]];
export class Hands {
  static waits = true;
  constructor(G) {
    this.G = G; const D = clamp(Math.round(G.D), 0, 4), r = G.rnd; this.beat = [0.85, 0.78, 0.66, 0.56, 0.48][D] * (1 - 0.08 * G.mg.round); this.t = -0.9; this.moves = []; let at = Math.floor(r() * 2); this.start = at; const n = 3 + D + G.mg.round;
    // a move: the two places that meet, and whether the nut goes over.  The last pass is a true one
    for (let i = 0; i < n; i++) { let to = Math.floor(r() * 3); if (to === at) to = (to + 1 + Math.floor(r() * 2)) % 3; const pass = i === n - 1 || i === 0 || r() < 0.6; this.moves.push({ a: at, b: to, pass }); if (pass) at = to; } this.right = at; this.end = null; this.pick = null; this.k = -1;
  }
  get still() { return this.t >= this.moves.length * this.beat; }
  get hint() { return this.still ? 'q_hands' : 'h_hands'; }
  buttons() { return this.still ? [0, 1, 2].map((k) => ({ k, spot: [AT[k][0], AT[k][1] - (k === 2 ? 2 : 8), 92, k === 2 ? 48 : 84] })) : []; }
  step(dt) { const was = this.still; this.t += dt; const k = Math.floor(this.t / this.beat); if (k !== this.k && k >= 0 && k < this.moves.length) { this.k = k; this.G.snd('step_sand', { gain: 0.4 }); } if (this.end) this.end.t += dt; if (!was && this.still) this.G.redo(); }
  choose(k) { if (this.end || !this.still) return; this.pick = k; this.end = { t: 0 }; const ok = k === this.right; this.G.snd(ok ? 'ui_confirm' : 'ui_back', { gain: 0.5 }); this.G.over(ok, ok ? 'hands_ok' : 'hands_bad'); }
  down() {} up() {}
  bot(bad) { if (this.still && !this.end) this.choose(bad ? (this.right + 1) % 3 : this.right); }
  draw(c) {
    c.fillStyle = lg(c, 0, 0, 0, H, '#251a12', '#3b2716'); c.fillRect(0, 0, W, H); c.fillStyle = rg(c, 220, 40, 220, 'rgba(255,190,100,0.3)', 'rgba(255,190,100,0)'); c.fillRect(0, 0, W, H); const sk = '#8f5b36';
    // the man sits behind the board: chest, necklace, belt cloth
    blob(c, [[136, 170], [128, 60], [160, 14], [280, 14], [312, 60], [304, 170]], lg(c, 130, 0, 310, 0, '#5f3a20', sk, '#6f4526')); line(c, [[186, 14], [220, 52], [254, 14]], 4, GOLD); disc(c, 220, 54, 6, '#c8553d'); blob(c, [[140, 122], [220, 114], [300, 122], [304, 146], [220, 142], [136, 146]], '#a33b2a', '#4c170f', 1.2); line(c, [[140, 126], [220, 118], [300, 126]], 2, GOLD); c.fillStyle = lg(c, 0, 144, 0, 160, '#7a5230', '#4a2d15'); c.fillRect(0, 146, W, 14);
    const i = Math.floor(this.t / this.beat), M = this.moves[i], q = clamp((this.t - i * this.beat) / this.beat), meet = M && this.t >= 0 ? Math.sin(q * Math.PI) : 0; const p = AT.map((a) => [...a]); let nutAt = this.start; for (let k = 0; k < Math.min(Math.max(0, i), this.moves.length); k++) if (this.moves[k].pass) nutAt = this.moves[k].b;
    let n = null; if (M && this.t >= 0) { const A = AT[M.a], B = AT[M.b], mid = M.b === 2 ? [AT[2][0] + (A[0] - 220) * 0.22, 124] : M.a === 2 ? [AT[2][0] + (B[0] - 220) * 0.22, 124] : [220, 82]; for (const k of [M.a, M.b]) if (k !== 2) p[k] = [lerp(AT[k][0], mid[0] + (AT[k][0] < 220 ? -19 : 19), meet), lerp(AT[k][1], mid[1], meet)]; const from = M.a === 2 ? [220, 128] : p[M.a], to = M.b === 2 ? [220, 128] : p[M.b]; if (M.pass) { const z = ease((q - 0.38) / 0.24); n = [lerp(from[0], to[0], z), lerp(from[1], to[1], z) - Math.sin(z * Math.PI) * 9]; if (q < 0.34 || q > 0.66) n = null; } if (q > 0.62 && M.pass) nutAt = M.b; }
    else if (this.t < 0) { n = [AT[this.start][0] + 2, AT[this.start][1] - 17]; }
    for (const k of [0, 1]) { const s = k ? 1 : -1; arm(c, 220 + s * 116, 24, p[k][0] + s * 12, p[k][1] - 10, 15, 9.5, sk); fist(c, p[k][0], p[k][1], 2.7, k ? 2.8 : 0.35, sk); }
    const show = this.end ? this.right : null; if (show !== null) { const a = AT[show]; n = [a[0], a[1] - (show === 2 ? 4 : 18)]; } if (n) { c.save(); c.shadowColor = '#ffd873'; c.shadowBlur = 12; nut(c, n[0], n[1], 8.4, 0.3, { hot: true }); c.restore(); } void nutAt;
    if (this.still) AT.forEach((a, k) => { const col = this.end ? (k === this.right ? '#ffd873' : k === this.pick ? '#c8553d' : null) : 'rgba(217,164,65,0.75)'; if (col) { c.beginPath(); c.ellipse(a[0], a[1] - (k === 2 ? 2 : 4), k === 2 ? 40 : 34, k === 2 ? 17 : 30, 0, 0, 7); c.strokeStyle = col; c.lineWidth = this.end ? 3 : 1.8; c.setLineDash(this.end ? [] : [6, 4]); c.stroke(); c.setLineDash([]); } });
  }
}
void shape; void limb; void CREAM;
