// What the last missions "The Better Song" and "The Price of a Name" need and nothing else has (docs/design/28-endings.md, package E12).
// A goal of type minigame with params.panel: a small bar at the foot of the screen with two buttons.  It is no window: the stick stays free,
// he walks while it is open, and nothing of the game stands still.  The C# runtime waits for the same MinigameResult and needs none of it.
//   tells   behind the screen, one guest after the other says something she can already judge: true or a lie?  { guests: [{ who, at, name, says: [{ t, lie, sign, why }] }] }
//   bids    three guests want the same thing; a lamp burns for each: { guests: [{ who, at, name, purse, stones, sign, honest, says: [{ t, lie }] }], goal: [easy, normal, hard],
//           lamp_s: [..], answers: { more, lie }, out_flag: "x." (+ who), clean_flag }.  Two lamps out: lost_flag.
//   song    a song line by line, the false words (one tap) and the true ones (hold): { lines: [{ false, true }], lords: [ids], only: "false"|"true"|null, count_flag, kind_flag }
//   fades   the same bar, but the words go away while he holds them: { lines: [{ true, stays }] }
// Any goal:  by_ear { at, help_s }  no mark: a lute plays at that place, and he finds it by its sound; who does not find it is shown the mark after a while (show_blip false)
//            servant { who: [ids], m, flag }  she goes by as a servant: who runs near them is looked at, and after a moment stopped (mps: how fast is a run, say: 'soft' for people who sleep)
//            drops { at, every_s }  one drop of water, again and again
//            board { at, m, flag }  a loose board in the floor: who treads on it is heard
//            turns_back { who, at_s }  he who walks away stops once and looks back
// params.lute: he has the lute in his arms while this goal runs (any goal).   params.chill: 0 to 1, how cold the hall is (any goal).
// Cost: the bar is plain HTML, drawn anew only when its words change; the lute 1 draw; the cold edge one layer, only while a song runs.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { audio } from '../audio/audio.js';
import { access } from '../ui/access.js';
import { part, plainMat } from './prop_plain.js';
import { MOVES } from './player/body.js';

const P = (d, k) => (d && d.params ? d.params[k] : undefined), len2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
export const PANELS = new Set(['tells', 'bids', 'song', 'fades']);
export const WORDS = {
  truth: { en: 'True', hi: 'सच' }, lie: { en: 'A lie', hi: 'झूठ' }, right: { en: 'Yes.', hi: 'हाँ।' }, wrong: { en: 'No.', hi: 'नहीं।' },
  ear: { en: 'Stand still and listen. Where does the lute play?', hi: 'रुककर सुनिए। वीणा कहाँ बज रही है?' }, seen: { en: 'The light shows you the way now.', hi: 'अब रोशनी आपको रास्ता दिखाती है।' }, slow: { en: 'Walk! A servant who runs is looked at.', hi: 'चलिए, दौड़िए मत! दौड़ती दासी पर सबकी नज़र जाती है।' },
  soft: { en: 'Slowly! They wake.', hi: 'धीरे! वे जाग जाएँगी।' },
  more: { en: 'Others pay more.', hi: 'दूसरे ज़्यादा देते हैं।' }, you_lie: { en: 'You are lying.', hi: 'आप झूठ बोल रहे हैं।' },
  window: { en: 'Go to his window in the screen.', hi: 'परदे में उसकी खिड़की पर जाइए।' }, windows: { en: 'Go to a window. A lamp is a guest\'s patience.', hi: 'किसी खिड़की पर जाइए। दीया मेहमान का धीरज है।' },
  up: { en: 'He goes higher: {n}', hi: 'वह दाम बढ़ाता है: {n}' }, caught: { en: 'You saw the lie. He pays for it: {n}', hi: 'झूठ पकड़ा। अब वह देता है: {n}' }, insult: { en: 'It was true. He is insulted.', hi: 'वह सच था। उसे बुरा लगा।' }, fooled: { en: 'It was a lie. He laughs at you.', hi: 'वह झूठ था। वह आप पर हँसता है।' }, top: { en: 'That is all he has: {n}', hi: 'उसके पास इतना ही है: {n}' },
  gone: { en: '{who} has left.', hi: '{who} चला गया।' }, thinks: { en: 'thinks', hi: 'सोचता है' }, ready: { en: 'speaks', hi: 'बोलता है' }, out: { en: 'gone', hi: 'गया' }, best: { en: 'Best price', hi: 'सबसे ऊँचा दाम' }, of: { en: 'you want {n}', hi: 'चाहिए {n}' },
  tap: { en: 'tap', hi: 'दबाएँ' }, hold: { en: 'hold', hi: 'दबाए रखें' }, line: { en: 'Line {n} of {m}', hi: 'पंक्ति {n} / {m}' }, silent: { en: 'You were silent. They look at you.', hi: 'आप चुप रहे। सब आपको देखते हैं।' }, lost: { en: 'The words are gone.', hi: 'शब्द चले गए।' }, warm: { en: 'They clap. Gold falls.', hi: 'तालियाँ। सोना गिरता है।' }, cold: { en: 'The hall is cold. Nobody claps.', hi: 'दरबार ठंडा है। कोई ताली नहीं।' },
};
export const levelNow = () => { const s = typeof document !== 'undefined' && document.body ? document.body.dataset.difficulty || '' : ''; return /easy|katha/i.test(s) ? 0 : /hard|maha/i.test(s) ? 2 : 1; };
const pick = (v, l) => (Array.isArray(v) ? v[l] ?? v[v.length - 1] : v);

// ---------------------------------------------------------------- the rules, without a picture (preview/test_last_missions_e12.mjs)
// three guests and one name.  Who tells the truth is pushed higher by the others' price; who lies is caught, and pays for it
export const STEP = 8, CAUGHT = 13, BACK = 8, GAIN = { up: 0.42, caught: 0.34, fooled: 0.06, insult: -0.32 }, REST = { up: 9, caught: 9, fooled: 5, insult: 5 }, START = 20;
export class Bids {
  constructor(c, level = 1, seed = 1) {
    this.goal = pick(c.goal, level); this.lampS = pick(c.lamp_s, level); this.step = pick(c.step, level) || STEP; this.level = level; this.seed = seed; this.t = 0; this.wrong = 0; this.n = 0; this.over = null;
    this.guests = c.guests.map((g, i) => ({ ...g, i, bid: START, lamp: 1, cool: i * 1.5, out: false, turn: 0, deck: this.shuffle(g.says, i) })); this.now = null;
  }
  // his sentences in a new order every evening, never two lies or two truths of his more than twice in a row
  shuffle(L, k) { const A = L.map((s, i) => [mix(this.seed * 7 + k * 31 + i), s]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), out = []; while (A.length) { const n = out.length, same = n > 1 && !!out[n - 1].lie === !!out[n - 2].lie, j = same ? A.findIndex((s) => !!s.lie !== !!out[n - 1].lie) : 0; out.push(A.splice(j < 0 ? 0 : j, 1)[0]); } return out; }
  get top() { return Math.max(...this.guests.filter((g) => !g.out).map((g) => g.bid), START); }
  get best() { return Math.max(...this.guests.filter((g) => !g.out && !g.stones).map((g) => g.bid), 0); }          // (the merchant's purse is stones: his price drives the others and wins nothing)
  ready(i) { const g = this.guests[i]; return !!g && !g.out && g.cool <= 0 && !this.over; }
  say(i) { const g = this.guests[i]; return g.deck[g.turn % g.deck.length]; }
  tick(dt, at = -1) {
    if (this.over) return; this.t += dt; for (const g of this.guests) { if (g.out) continue; g.cool = Math.max(0, g.cool - dt); if (g.i !== at) g.lamp -= dt / this.lampS; if (g.lamp <= 0) { g.lamp = 0; g.out = true; this.left = g; } }
    if (this.guests.filter((g) => g.out).length > 1 || !this.guests.some((g) => !g.out && !g.stones)) this.over = 'lost';
  }
  answer(i, lie) {
    if (!this.ready(i)) return null; const g = this.guests[i], s = this.say(i), top = this.top; this.n++; g.turn++; let r;
    if (s.lie && lie) { r = 'caught'; g.bid = top + CAUGHT; } else if (s.lie) { r = 'fooled'; g.bid = Math.max(START, g.bid - BACK); } else if (lie) { r = 'insult'; g.bid = Math.max(START, g.bid - BACK); } else { r = 'up'; g.bid = Math.max(g.bid, top + this.step); }
    const over = g.bid > g.purse; if (over) g.bid = g.purse; if (r === 'fooled' || r === 'insult') this.wrong++;
    g.lamp = clamp(g.lamp + GAIN[r]); g.cool = REST[r]; if (this.best >= this.goal) this.over = 'won'; return over && (r === 'up' || r === 'caught') ? 'top' : r;
  }
}
// a song line by line: the false words are quick and please, the true ones must be held, and the hall goes cold
export const HOLD_S = [1.0, 1.4, 1.8], LINE_S = [9, 7.5, 6.5];
export class Song {
  constructor(c, level = 1) { this.lines = c.lines; this.only = c.only || null; this.fades = c.panel === 'fades'; this.hold = this.fades ? 2.6 : HOLD_S[level]; this.lineS = this.fades ? 1e9 : LINE_S[level] + (this.only ? 3 : 0); this.i = 0; this.held = 0; this.left = this.lineS; this.warm = c.warm ?? 0.5; this.sung = []; this.over = false; this.rest = 0; }
  get line() { return this.lines[this.i]; }
  tick(dt, holds) {
    if (this.over) return null; if (this.rest > 0) { this.rest -= dt; if (this.rest <= 0) this.next(); return null; }
    if (holds && this.only !== 'false') { this.held += dt; if (this.held >= this.hold) return this.sing('true'); } else if (!this.fades) this.held = Math.max(0, this.held - dt * 2);
    this.left -= dt; return this.left <= 0 ? this.sing('silent') : null;
  }
  tap() { return this.over || this.rest > 0 || this.only === 'true' || this.fades ? null : this.sing('false'); }
  sing(k) { this.sung.push(k); this.warm = clamp(this.warm + (k === 'false' ? 0.2 : k === 'true' ? -0.28 : -0.12)); this.rest = 1.9; return k; }
  next() { this.i++; this.held = 0; this.left = this.lineS; if (this.i >= this.lines.length) this.over = true; }
  get trues() { return this.sung.filter((x) => x === 'true').length; }
  get kind() { const t = this.trues; return t === 0 ? 'false' : t >= this.lines.length - 1 ? 'true' : 'mixed'; }
}
// how much of a line is still there while he holds it: the letters go from the end, every second one first
export function fading(text, k) { if (k <= 0) return text; const L = [...text], n = L.length; return L.map((c, i) => (c === ' ' || mix(i * 3 + n) * 0.6 + 0.4 * (1 - i / n) > k ? c : '·')).join(''); }

// ---------------------------------------------------------------- the picture
const CSS = `#game-ui .e12 { display: none; position: fixed; left: 50%; bottom: calc(var(--sa-b, 0px) + 10px); transform: translateX(-50%); width: min(47vw, 440px); min-width: 300px; z-index: 6; pointer-events: none; font-size: 14px; line-height: 1.3; color: #f1e3c4; text-shadow: 0 1px 2px #000; }
#game-ui .e12.on { display: block; animation: gfade 0.25s; } #game-ui .e12 .row { display: flex; gap: 8px; justify-content: center; } #game-ui .e12 .say { margin: 6px auto; padding: 7px 12px; border-radius: 6px; background: rgba(10,6,3,0.78); text-align: center; } #game-ui .e12 .say b { color: #ffd873; } #game-ui .e12 .say i { display: block; font-size: 13px; color: #cdb98f; font-style: normal; } #game-ui .e12 .say:empty { display: none; }
#game-ui .e12 button { flex: 1; min-height: 50px; padding: 5px 8px; border: 1px solid rgba(227,173,74,0.75); border-radius: 8px; background: rgba(20,13,7,0.86); color: #f1e3c4; font: 600 14px/1.2 inherit; font-family: inherit; pointer-events: auto; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; position: relative; overflow: hidden; } #game-ui .e12 button small { display: block; font-size: 11px; color: #cdb98f; font-weight: 400; } #game-ui .e12 button u { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; background: rgba(217,164,65,0.38); transform-origin: 0 0; transform: scaleX(0); text-decoration: none; } #game-ui .e12 button span { position: relative; } #game-ui .e12 button.cold { border-color: #8fb0d8; } #game-ui .e12 button.cold u { background: rgba(143,176,216,0.4); }
#game-ui .e12 .g { flex: 1; padding: 4px 6px 5px; border-radius: 6px; background: rgba(10,6,3,0.72); text-align: center; font-size: 12px; border: 1px solid transparent; } #game-ui .e12 .g.at { border-color: #ffd873; } #game-ui .e12 .g.out { opacity: 0.45; } #game-ui .e12 .g b { color: #ffd873; font-size: 15px; } #game-ui .e12 .g.rd em { color: #ffd873; font-weight: 700; } #game-ui .e12 em { font-style: normal; color: #cdb98f; } #game-ui .e12 .bar { height: 5px; margin-top: 3px; border-radius: 3px; background: #2a1b10; overflow: hidden; } #game-ui .e12 .bar i { display: block; height: 100%; background: linear-gradient(90deg, #e08a24, #ffd873); transform-origin: 0 0; } #game-ui .e12 .low i { background: #d8674c; }
#game-ui.cine .e12, body.ui-on .e12, body.hc-modal .e12, body:has(#game-ui .g-choices.on) .e12 { display: none !important; } #e12-cold { position: fixed; inset: 0; pointer-events: none; opacity: 0; z-index: 1; background: radial-gradient(ellipse 75% 75% at 50% 50%, rgba(40,70,120,0) 35%, rgba(22,44,86,0.62) 100%); will-change: opacity; }`;
// the lute as he holds it before him, in his own frame (z is ahead)
let luteG = null; function luteMesh() { if (!luteG) { const Q = []; part(Q, new THREE.SphereGeometry(0.17, 12, 9).scale(1, 1.15, 0.6), 0x7a4a26, -0.14, 1.02, 0.25, 0, 0, 0.5); part(Q, new THREE.SphereGeometry(0.1, 10, 7).scale(1, 1, 0.5), 0xc79a55, -0.14, 1.03, 0.33); part(Q, new THREE.CylinderGeometry(0.022, 0.022, 0.8, 6), 0x3d2817, 0.24, 1.25, 0.25, 0, 0, -1.02); part(Q, new THREE.SphereGeometry(0.05, 8, 6), 0xc9962f, 0.58, 1.46, 0.25); luteG = mergeGeometries(Q); } const m = new THREE.Mesh(luteG, plainMat); m.name = 'e12_lute'; m.raycast = () => {}; return m; }
MOVES.e12_strum = { armR: [0.3, -0.85, 0.35, -0.75, 0.1, 0.65, 1], armL: [-0.5, -0.6, 0.55, 0.15, 0.55, 0.8, 1] }; MOVES.e12_strum_2 = { armR: [0.3, -0.85, 0.35, -0.75, -0.16, 0.65, 1], armL: [-0.5, -0.6, 0.55, 0.15, 0.5, 0.85, 1] };
// the tune: five notes up and back; the false one quick and high, the true one low and slow
const TUNE = [1, 1.125, 1.25, 1.5, 1.667, 1.5, 1.25, 1.125];

export class LastMissionsE12 {
  constructor(sys) {
    this.sys = sys; this.g = sys.g; this.o = null; this.M = null; this.el = null; this.down = false; this.lute = null; this.cold = 0; this.coldTo = 0; this.beat = 0; this.noteT = 0; this.noteN = 0; this.counts = { answers: 0, lines: 0 }; const b = this.g.bus;
    b.on('ObjectiveStarted', (e) => this.begin(e.def)); for (const k of ['ObjectiveEnded', 'ObjectiveCompleted']) b.on(k, (e) => this.end(e.objectiveId)); for (const k of ['MissionEnded', 'MissionRetry', 'MissionSkipped']) b.on(k, () => this.end(null));
  }
  word(w, v = {}) { const t = typeof w === 'string' ? WORDS[w] : w; if (!t) return ''; return Object.entries(v).reduce((x, [a, c]) => x.replace(`{${a}}`, c), t[this.g.hud.lang] || t.en || ''); }
  flag(f, v = true) { const c = this.sys.ctx; if (f && c) c.setFlag(f, v); }
  one(id) { const n = this.sys.entities(id)[0]; return n && !n.gone ? n : null; }
  // the small window waits for the line that is said as the goal begins (at most nine seconds): it lay over the words
  lineFirst() { if (this.shown) return false; const H = this.g.hud, on = this.t < 9 && !!(H.render && H.render.sub); if (!on) { this.shown = true; if (this.el) this.el.classList.add('on'); } return !this.shown; }
  quiet() { const g = this.g; return !!(g.cine || this.sys.dark || (g.runner && g.runner.state !== 'stage') || (g.inputLocked && g.inputLocked())); }
  begin(d) {
    if (!d) return; if (P(d, 'lute')) this.luteOf = d.id; if (P(d, 'chill') !== undefined) this.coldTo = Number(P(d, 'chill')); else if (!P(d, 'panel')) this.coldTo = 0;
    if (P(d, 'by_ear')) this.E = { d, c: P(d, 'by_ear'), t: 0, n: 0, all: 0, own: d.show_blip }; if (P(d, 'servant')) this.V = { d, c: P(d, 'servant'), v: 0, told: -9 }; if (P(d, 'board')) this.B = { d, c: P(d, 'board') }; if (P(d, 'turns_back')) this.R = { d, c: P(d, 'turns_back'), t: 0 }; if (P(d, 'drops')) this.D = { id: d.id, c: P(d, 'drops'), t: 0.4 };
    const k = P(d, 'panel'); if (!PANELS.has(k)) return; const p = d.params, L = levelNow();
    this.o = d; this.kind = k; this.level = L; this.down = false; this.told = ''; this.toldT = 0; this.sayT = 0; this.atWas = -2; this.key = ''; this.t = 0;
    if (k === 'bids') this.M = new Bids(p, L, 1 + Math.floor((this.g.simT || 0) * 10) % 97);
    else if (k === 'tells') this.M = { i: 0, j: 0, wrong: 0, rest: 0, guests: p.guests, over: false }; else this.M = new Song(p, L);
    this.build(); this.shown = false;
  }
  end(id) {
    if (this.R && this.R.n) { this.R.n.ai = null; } for (const k of ['E', 'V', 'B', 'R']) if (this[k] && (id === null || this[k].d.id === id)) { const x = this[k]; if (x.lit) { if (x.own === undefined) delete x.d.show_blip; else x.d.show_blip = x.own; } this[k] = null; } if (this.D && id === null) this.D = null;
    if (this.luteOf && (id === null || this.luteOf === id)) this.luteOf = null; if (id === null) this.coldTo = 0;
    if (this.o && (id === null || this.o.id === id)) { this.o = this.M = null; this.down = false; if (this.el) this.el.classList.remove('on'); }
  }
  finish(ok, score = 0) { const d = this.o; this.end(d.id); this.g.bus.emit('MinigameResult', { minigame: d.minigame ?? P(d, 'kind'), objectiveId: d.id, success: ok, score }); }
  build() {
    if (this.el || typeof document === 'undefined' || !this.g.hud || !this.g.hud.bottom) return; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); const el = (this.el = document.createElement('div')); el.className = 'e12'; el.innerHTML = '<div class="row top"></div><div class="say"></div><div class="row btn"><button type="button" data-e12="0"><u></u><span></span></button><button type="button" data-e12="1"><u></u><span></span></button></div>'; (this.g.hud.bottom.parentElement || document.body).append(el);
    this.ui = { top: el.querySelector('.top'), say: el.querySelector('.say'), row: el.querySelector('.btn'), b: [...el.querySelectorAll('button')] };
    this.ui.b.forEach((b, i) => { b.addEventListener('pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); e.stopPropagation(); this.finger = e.pointerId; this.press(i, true); }); b.addEventListener('contextmenu', (e) => e.preventDefault()); });
    for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, (e) => { if (e.pointerId === this.finger) this.press(1, false); }); window.addEventListener('blur', () => this.press(1, false));
    const key = (e, dn) => { const i = { Digit1: 0, Digit2: 1, Numpad1: 0, Numpad2: 1 }[e.code]; if (!this.o || i === undefined || e.repeat || this.quiet()) return; e.preventDefault(); e.stopImmediatePropagation(); this.press(i, dn); }; window.addEventListener('keydown', (e) => key(e, true), true); window.addEventListener('keyup', (e) => key(e, false), true);
    const c = (this.coldEl = document.createElement('div')); c.id = 'e12-cold'; document.body.append(c);
  }
  // a finger on one of the two buttons
  press(i, dn) {
    if (!this.M || (dn && this.quiet())) { this.down = false; return; }
    if (this.kind === 'song' || this.kind === 'fades') { if (i === 1) this.down = access.taps ? (dn ? !this.down : this.down) : dn; else if (dn) this.heard(this.M.tap()); return; }
    if (dn) this.judge(i === 1);
  }
  pad() { let p = null; try { p = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find((x) => x && x.buttons && x.buttons.length > 15); } catch { /* none */ } const a = p && p.buttons[14].pressed, b = p && p.buttons[15].pressed; if (a && !this.padA) this.press(0, true); if (!!b !== !!this.padB) this.press(1, !!b); this.padA = a; this.padB = b; }

  // ================================================================ behind the screen
  guestAt(hero) { const L = (this.M.guests || []); for (let i = 0; i < L.length; i++) { const p = this.g.locF0(L[i].at); if (p && len2(p, hero) < 1.55) return i; } return -1; }
  current() { const M = this.M; if (this.kind === 'tells') { const g = M.guests[M.i]; return g && { g, s: g.says[M.j] }; } if (this.at < 0) return null; const g = M.guests[this.at]; return M.ready(this.at) ? { g, s: M.say(this.at) } : null; }
  judge(lie) {
    const M = this.M; if (this.kind === 'tells') {
      if (M.rest > 0 || this.at !== M.i) return; const { s } = this.current(), ok = !!s.lie === lie; if (!ok) M.wrong++; this.tell(`<b>${this.word(ok ? 'right' : 'wrong')}</b> ${this.word(s.why)}`, 99); M.rest = 3.6; this.counts.answers++; this.ping(ok); return;
    }
    if (this.at < 0 || this.sayT < 0.25) return; const g = M.guests[this.at], r = M.answer(this.at, lie); if (!r) return; this.counts.answers++; this.sayT = 0; const ok = r === 'up' || r === 'caught' || r === 'top'; this.tell(`<b>${this.word(r, { n: g.bid })}</b>`, 2.6); this.ping(ok); this.act(g.who, r === 'insult' ? 'angry' : r === 'fooled' ? 'laugh' : r === 'caught' ? 'afraid' : 'think', 2.2);
  }
  act(who, a, seconds) { const n = this.one(who); if (n && this.g.acting && a) try { this.g.acting.perform(n.id, a, { seconds }); } catch { /* he stands still */ } }
  ping(ok) { try { audio.play(ok ? 'chime_gold' : 'hit_wood', { gain: ok ? 0.5 : 0.55, rate: ok ? 1 : 0.7, bus: 'ui' }); } catch { /* no sound */ } }
  tell(html, s) { this.told = html; this.toldT = s; }
  behind(dt, hero) {
    const M = this.M; this.at = this.guestAt(hero); if (this.at !== this.atWas) { this.atWas = this.at; this.sayT = 0; }
    if (this.kind === 'tells') {
      if (M.rest > 0) { M.rest -= dt; if (M.rest <= 0) { this.toldT = 0; this.sayT = 0; if (++M.j >= M.guests[M.i].says.length) { M.j = 0; M.i++; } if (M.i >= M.guests.length) { this.flag(P(this.o, 'wrong_flag'), M.wrong); return this.finish(true, M.guests.length); } } return; }
    } else {
      M.tick(dt, this.at >= 0 && M.ready(this.at) ? this.at : -1);
      if (M.left) { const g = M.left; M.left = null; this.flag((P(this.o, 'out_flag') || 'e12.out_') + g.who, true); this.tell(this.word('gone', { who: this.word(g.name) }), 3); this.ping(false); this.act(g.who, 'angry', 3); }
      if (M.over) { this.flag(P(this.o, 'clean_flag'), M.over === 'won' && M.wrong === 0); this.flag(P(this.o, 'paid_flag'), M.best); return this.finish(M.over === 'won', M.best); }
    }
    const c = this.current(); if (c && (this.kind === 'bids' || this.at === M.i)) { if (this.sayT === 0) { const w = c.s.sign || (c.s.lie ? c.g.sign : c.g.honest) || {}; this.act(c.g.who, w.act, 3.4); } this.sayT += dt; } else this.sayT = 0;
  }
  // what stands over the two buttons.  The sign of his body comes in words too, a little later (on Hard only for a moment)
  sign(c) { const w = c.s.sign || (c.s.lie ? c.g.sign : c.g.honest); if (!w || !w.t) return ''; const a = this.kind === 'tells' ? 0.8 : [1.0, 1.6, 2.0][this.level], z = this.kind === 'bids' && this.level === 2 ? a + 1.6 : 1e9; return this.sayT > a && this.sayT < z ? `<i>${this.word(w.t)}</i>` : ''; }
  drawBehind() {
    const M = this.M, U = this.ui, c = this.current(), here = c && (this.kind === 'bids' || this.at === M.i) && !(M.rest > 0), A = P(this.o, 'answers') || {};
    const say = this.toldT > 0 ? this.told : here ? `${this.word(c.s.t)}${this.sign(c)}` : this.kind === 'tells' ? `<i>${this.word(M.guests[M.i] ? M.guests[M.i].name : '')}: ${this.word('window')}</i>` : this.at < 0 ? `<i>${this.word('windows')}</i>` : '';
    const gs = this.kind === 'bids' ? M.guests.map((g, i) => `<div class="g${i === this.at ? ' at' : ''}${g.out ? ' out' : ''}${!g.out && g.cool <= 0 ? ' rd' : ''}${g.lamp < 0.3 ? ' low' : ''}">${this.word(g.name)}<br><b>${g.bid}</b> <em>${this.word(g.out ? 'out' : g.cool > 0 ? 'thinks' : 'ready')}</em><div class="bar"><i></i></div></div>`).join('') : '';
    const k = [say, here && !(this.toldT > 0), gs].join('|'); if (k !== this.key) {
      this.key = k; U.say.innerHTML = say; U.top.innerHTML = gs; this.bars = [...U.top.querySelectorAll('.bar i')]; U.row.style.visibility = here && !(this.toldT > 0) ? 'visible' : 'hidden';
      const two = this.kind === 'tells' ? ['truth', 'lie'] : [A.more || 'more', A.lie || 'you_lie']; two.forEach((w, i) => { U.b[i].lastChild.textContent = this.word(w); U.b[i].classList.toggle('cold', i === 1); U.b[i].style.display = ''; U.b[i].firstChild.style.transform = 'scaleX(0)'; });
    }
    if (this.kind === 'bids') M.guests.forEach((g, i) => { const e = this.bars[i], w = Math.round(g.lamp * 100); if (e && e._w !== w) { e._w = w; e.style.transform = `scaleX(${w / 100})`; } });
  }

  // ================================================================ the song
  heard(k) {
    if (!k) return; const M = this.M, p = this.o.params; this.counts.lines++; this.down = false; if (this.kind === 'fades') { this.tell(M.line.stays ? '' : this.word('lost'), 1.8); return; }
    const hall = (p.lords || []).map((w) => this.one(w)).filter(Boolean); if (k === 'false') { if (!p.only) this.tell(`<i>${this.word('warm')}</i>`, 1.8); hall.forEach((n, i) => { if (this.g.acting) this.g.acting.perform(n.id, i % 2 ? 'laugh' : 'cheer', { seconds: 2.4 }); }); this.sound('claps', 0.8 * (0.4 + M.warm)); this.sound('chime_gold', 0.6, 0.35); }
    else { this.tell(`<i>${this.word(k === 'true' ? 'cold' : 'silent')}</i>`, 1.8); hall.forEach((n, i) => { if (this.g.acting) this.g.acting.perform(n.id, i % 2 ? 'stern' : 'bow_head', { seconds: 4 }); }); }
    if (!p.only) this.flag(p.gold_flag, M.sung.filter((x) => x === 'false').length);
  }
  sound(n, gain = 1, delay = 0, rate = 1) { try { audio.play(n, { gain, delay, rate }); } catch { /* no sound */ } }
  singing(dt) {
    const M = this.M, p = this.o.params; if (this.g.hud.mute) return; this.heard(M.tick(dt, this.down)); if (!p.calm) this.coldTo = clamp(1 - M.warm * 1.25) * (p.only ? 0 : 1);
    this.noteT -= dt; if (this.noteT <= 0) { const last = M.sung[M.sung.length - 1], slow = this.down || p.slow || (M.rest > 0 && last !== 'false'); this.noteT = slow ? 0.62 : 0.3; const r = TUNE[this.noteN++ % TUNE.length] * (slow ? 0.75 : 1.5); if (!(this.kind === 'fades' && M.held > M.hold * 0.5 && !M.line.stays)) this.sound('vina', slow ? 0.55 : 0.4, 0, r); if (!slow && !p.calm && this.noteN % 2) this.sound('dhol_tilli', 0.28); }
    if (M.over) { this.flag(p.count_flag, M.trues); this.flag(p.kind_flag, M.kind); this.finish(true, M.trues); }
  }
  drawSong() {
    const M = this.M, U = this.ui, L = M.line; if (!L) return; const fade = this.kind === 'fades', k = fade && !L.stays ? M.held / M.hold : 0, rest = M.rest > 0;
    const text = this.toldT > 0 ? this.told : `<i>${this.word('line', { n: M.i + 1, m: M.lines.length })}</i>`, key = [text, M.i, rest, Math.round(k * 12)].join('|');
    if (key !== this.key) {
      this.key = key; U.top.innerHTML = ''; U.say.innerHTML = text; U.row.style.visibility = rest && !fade ? 'hidden' : 'visible'; const own = [L.false, L.true]; [0, 1].forEach((i) => { const b = U.b[i], w = own[i]; b.style.display = !w || (M.only && M.only !== ['false', 'true'][i]) ? 'none' : ''; b.classList.toggle('cold', i === 1 && !fade); if (w) b.lastChild.innerHTML = `${fade ? fading(this.word(w), k) : this.word(w)}<small>${this.word(i ? 'hold' : 'tap')}</small>`; });
    }
    U.b[1].firstChild.style.transform = `scaleX(${clamp(M.held / M.hold).toFixed(2)})`; if (M.lineS < 99) U.b[0].firstChild.style.transform = `scaleX(${clamp(M.left / M.lineS).toFixed(2)})`;
  }

  // ================================================================ by ear, as a servant, the drop
  listening(dt, hero) {
    const E = this.E, p = this.g.locF0(E.c.at); if (!p) return; E.t -= dt; E.all += dt; const m = len2(p, hero), L = this.level = levelNow(), help = (Number(E.c.help_s) || 35) * [0.5, 1, 1.5][L];
    if (E.t <= 0) { const n = E.n++, rest = n % 9 === 8; E.t = rest ? 1.5 : 0.52; if (!rest) { const q = p.clone(); q.y += 1; try { audio.play('vina', { pos: this.g.sceneOf(q), gain: 1, ref: 7, prio: 2, rate: TUNE[n % 9] * 0.75 }); } catch { /* no sound */ } } }
    if (E.all > 7 && !E.told && m > 8) { E.told = true; this.g.hud.toast(this.word('ear'), 3.6); } if (E.all > help && !E.lit && m > 6) { E.lit = true; E.d.show_blip = true; this.g.hud.toast(this.word('seen'), 3.2); }
  }
  // she is a servant with a jar: near people who talk she must not run.  v: 0 nobody looks, 1 they stop her
  serving(dt, hero) {
    const S = this.V, near = [].concat(S.c.who || []).map((w) => this.one(w)).filter((n) => n && len2(n.pos, hero) < (Number(S.c.m) || 13)), fast = (this.g.state.speed || 0) > (Number(S.c.mps) || 2.1); S.v = clamp(S.v + (near.length && fast ? dt / [1.9, 1.2, 0.8][levelNow()] : -dt * 0.5)); S.t = (S.t || 0) + dt;
    if (near.length && fast && S.t - S.told > 4) { S.told = S.t; this.g.hud.toast(this.word(S.c.say || 'slow'), 2.4); if (!S.c.say) for (const n of near) if (this.g.acting) this.g.acting.perform(n.id, 'stern', { seconds: 2 }); } if (S.v >= 1 && !S.over) { S.over = true; this.flag(S.c.flag); }
  }
  creaking(hero) { const B = this.B, p = this.g.locF0(B.c.at); if (!p || B.over || len2(p, hero) > (Number(B.c.m) || 0.9) || (this.g.state.speed || 0) < 0.2) return; B.over = true; try { audio.play('hit_wood', { pos: this.g.sceneOf(p), gain: 1, rate: 0.55, ref: 8 }); } catch { /* no sound */ } this.flag(B.c.flag); }
  turning(dt, hero) {
    const R = this.R, n = this.one(R.c.who); R.t += dt; if (!n) return; const a = Number(R.c.at_s) || 4; if (R.t > a && R.t < a + 2.6) { if (!R.n) { R.n = n; n.ai = () => { n.speed = 0; const y = Math.atan2(this.g.heroF0().x - n.pos.x, this.g.heroF0().z - n.pos.z), t = Math.atan2(Math.sin(y - n.yaw), Math.cos(y - n.yaw)); n.yaw += t * 0.12; return true; }; } } else if (R.n) { R.n.ai = null; R.n = null; }
  }
  dropping(dt) { const D = this.D; if ((D.t -= dt) > 0) return; D.t = Number(D.c.every_s) || 2.6; const p = this.g.locF0(D.c.at); try { audio.play('drop', p ? { pos: this.g.sceneOf(p), gain: 1, ref: 7, prio: 2 } : { gain: 0.7 }); } catch { /* no sound */ } }

  // ================================================================ every step
  update(dt) {
    this.holdLute(dt); if (this.cold !== this.coldTo || this.coldShown) { this.cold += clamp(this.coldTo - this.cold, -dt * 0.5, dt * 0.5); const v = Math.round(this.cold * 50) / 50; if (this.coldEl && v !== this.coldShown) { this.coldShown = v; this.coldEl.style.opacity = v; this.coldEl.style.display = v > 0 ? 'block' : 'none'; } }
    if (this.D) this.dropping(dt); if ((this.E || this.V || this.B || this.R) && !this.quiet()) { const h = this.g.heroF0(); if (this.E) this.listening(dt, h); if (this.V) this.serving(dt, h); if (this.B) this.creaking(h); if (this.R) this.turning(dt, h); }
    if (!this.o || !this.M) return; if (this.quiet()) { this.down = false; return; } this.t += dt; if (this.lineFirst()) return; this.toldT = Math.max(0, this.toldT - dt); this.pad(); const a = this.g.autopilot; if (a && a.on) this.auto(dt);
    if (!this.M) return; if (this.kind === 'bids' || this.kind === 'tells') this.behind(dt, this.g.heroF0()); else this.singing(dt);
    if (this.M && this.el) { if (this.kind === 'bids' || this.kind === 'tells') this.drawBehind(); else this.drawSong(); }
  }
  holdLute(dt) {
    const c = this.g.c, h = c && c.hero && c.hero.obj; if (!this.luteOf || !h) { if (this.lute) { this.lute.removeFromParent(); this.lute = null; } return; }
    if (!this.lute) this.lute = luteMesh(); if (this.lute.parent !== h) h.add(this.lute); this.beat -= dt; if (this.beat <= 0 && c.heroControls && c.heroControls.heroGesture && !this.g.cine) { this.beat = 0.5; this.strum = !this.strum; c.heroControls.heroGesture(this.strum ? 'e12_strum' : 'e12_strum_2', 0.9); }
  }
  // where he should stand now and which button is right: for the test's robot and the thumb test; nothing of the game reads it
  testApi() {
    const M = this.M; if (this.E && !this.E.lit) return { next: this.g.locF0(this.E.c.at), press: null }; if (!M) return { next: null, press: null, slow: !!this.V }; if (this.kind === 'song' || this.kind === 'fades') { const t = M.only ? M.only === 'true' : this.kind === 'fades' || (this.wish ? this.wish === 'true' : M.i % 2 === 1); return { next: null, press: M.rest > 0 ? null : t ? 1 : 0, hold: t ? M.hold : 0, line: M.i }; }
    let i = this.kind === 'tells' ? M.i : -1; if (this.kind === 'bids') { const L = M.guests.filter((g) => !g.out).sort((a, b) => (a.cool > 2.5) - (b.cool > 2.5) || a.lamp - b.lamp); const cur = this.at >= 0 && M.ready(this.at) ? this.at : -1; i = cur >= 0 ? cur : L[0] ? L[0].i : -1; }
    const c = this.at === i && this.current(); return { next: i >= 0 && this.g.locF0(M.guests[i].at), who: i, at: this.at, press: c && !(M.rest > 0) && !(this.toldT > 0) ? (c.s.lie ? 1 : 0) : null, seen: this.sayT };
  }
  auto(dt) { const T = this.testApi(); this.waits = T.press === null ? 0 : (this.waits || 0) + dt; if (T.press === null) { this.down = false; return; } if (T.hold) { if (this.waits > 1) this.down = true; return; } if (this.waits > 2.2) { this.waits = 0; this.press(T.press, true); } }
}
