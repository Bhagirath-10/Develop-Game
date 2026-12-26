// Look and choose: a question and three little pictures (signs.js).  Tracking in the dust, a loose pin, the shallow place in
// a river, a voice in the dark.  No clock: the eye is asked, not the hand.  A wrong choice says what it really was.
import { clamp } from './art.js';
import { card, MOVES, CW, CH } from './signs.js';

const feet = (kind, o = {}) => ({ art: 'feet', kind, ...o });
// what a print is, when he took the wrong one (words k_*)
const nameOf = (x) => (x.art === 'ruts' ? (x.team === 'horse' ? 'chariot' : 'oxcart') : x.art === 'furrow' ? 'mace' : x.art === 'winding' ? 'snake' : x.art === 'dots' ? 'stick' : x.kind);
// the questions.  Each gives { q, ok, cards: [the right one first] }; a card's `no` says why it is wrong
const Q = {
  which: (k, others) => ({ q: 'q_' + k, ok: 'k_' + k, cards: [k, ...others].map((x) => (typeof x === 'string' ? { ...feet(x), no: 'k_' + x } : { ...x, no: 'k_' + nameOf(x) })) }),
  fresh: (o, D) => ({ q: 'q_fresh', ok: 'y_fresh', cards: (D >= 3 ? [0, 0.62, 0.85] : [0, 0.7, 1]).map((old) => ({ ...o, old, no: 'n_fresh' })) }),
  away: (o) => ({ q: 'q_away', ok: 'y_away', cards: [{ ...o }, { ...o, down: true, no: 'n_away' }, { ...o, down: true, no: 'n_away' }] }),
  heavy: (o) => ({ q: 'q_heavy', ok: 'y_heavy', cards: [{ ...o, deep: 1 }, { ...o, no: 'n_heavy' }, { ...o, old: 0.2, no: 'n_heavy' }] }),
  run: (o) => ({ q: 'q_run', ok: 'y_run', cards: [{ ...o, run: true, gap: 40, deep: 0.5 }, { ...o, no: 'n_run' }, { ...o, gap: 20, no: 'n_run' }] }),
  lame: () => ({ q: 'q_lame', ok: 'y_lame', cards: [feet('deer', { lame: true }), feet('deer', { no: 'n_lame' }), feet('deer', { gap: 29, no: 'n_lame' })] }),
  fawn: () => ({ q: 'q_fawn', ok: 'y_fawn', cards: [feet('deer', { fawn: true }), feet('deer', { no: 'n_fawn' }), feet('deer', { two: true, no: 'n_fawn2' })] }),
  rider: () => ({ q: 'q_rider', ok: 'y_rider', cards: [feet('cow', { rider: true }), feet('cow', { herd: true, no: 'n_rider' }), feet('cow', { many: true, no: 'n_rider' })] }),
  many: (k) => ({ q: 'q_many', ok: 'y_many', cards: [feet(k, { many: true }), feet(k, { no: 'n_many' }), feet(k, { two: true, no: 'n_many' })] }),
  alone: (k) => ({ q: 'q_alone', ok: 'y_alone', cards: [feet(k), feet(k, { two: true, no: 'n_alone' }), feet(k, { many: true, no: 'n_alone' })] }),
  mace: () => ({ q: 'q_mace', ok: 'k_mace', cards: [{ art: 'furrow' }, { art: 'winding', no: 'k_snake' }, { art: 'dots', no: 'k_stick' }] }),
  step: (i) => ({ q: 'q_step', ok: 'y_step', cards: [{ art: 'step' }, ...[[{ back: true, no: 'n_back' }, { kind: 'cow', no: 'k_cow' }], [{ far: true, no: 'n_far' }, { kind: 'dog', no: 'k_dog' }], [{ same: true, no: 'n_same' }, { back: true, no: 'n_back' }]][i % 3].map((x) => ({ art: 'step', ...x }))], ground: 'mud' }),
  pin: (D) => ({ q: 'q_pin', ok: 'y_pin', cards: [{ art: 'pin', loose: [6, 6, 5, 4, 3.4][D] }, { art: 'pin', no: 'n_pin' }, { art: 'pin', no: 'n_pin' }] }),
  strap: () => ({ q: 'q_strap', ok: 'y_strap', cards: [{ art: 'strap', worn: true }, { art: 'strap', no: 'n_strap' }, { art: 'strap', seam: true, no: 'n_strap' }] }),
  spoke: (i, r) => ({ q: 'q_spoke', ok: 'y_spoke', cards: [{ art: 'spoke', crack: Math.floor(r() * 12) }, { art: 'spoke', rot: 0.1, no: 'n_spoke' }, { art: 'spoke', rot: 0.2, no: 'n_spoke' }] }),
  ford: () => ({ q: 'q_ford', ok: 'y_ford', cards: [{ art: 'ford' }, { art: 'ford', water: true, no: 'n_ford' }, { art: 'ford', water: true, no: 'n_ford' }] }),
  voice: () => ({ q: 'q_voice', ok: 'y_voice', cards: [{ art: 'voice', man: true }, { art: 'voice', no: 'n_voice' }, { art: 'voice', no: 'n_voice' }] }),
  field: (i) => [
    { q: 'q_sunk', ok: 'y_sunk', cards: [{ art: 'field', what: 'sunk' }, { art: 'field', what: 'flat', no: 'n_flat' }, { art: 'field', what: 'broken', no: 'n_broken' }] },
    { q: 'q_rope', ok: 'y_rope', cards: [{ art: 'field', what: 'rope' }, { art: 'field', what: 'altar', no: 'n_altar' }, { art: 'field', what: 'palm', no: 'n_palm' }] },
    { q: 'q_bow', ok: 'y_bow', cards: [{ art: 'field', what: 'bow' }, { art: 'field', what: 'whole', no: 'n_whole' }, { art: 'field', what: 'spear', no: 'n_spear' }] }][i % 3],
};
const CART = { art: 'ruts', team: 'cow', broad: true }, CHARIOT = { art: 'ruts', team: 'horse' };
const THEMES = {
  deer: (i, D) => [() => Q.which('deer', ['cow', 'dog']), () => Q.fresh(feet('deer'), D), () => Q.away(feet('deer')), () => Q.run(feet('deer')), () => Q.which('deer', ['horse', 'cat'])][i % 5](),
  doe: (i, D) => [() => Q.which('deer', ['cow', 'dog']), () => Q.lame(), () => Q.fawn(), () => Q.fresh(feet('deer', { lame: true }), D), () => Q.away(feet('deer', { lame: true }))][i % 5](),
  dog: (i, D) => [() => Q.which('dog', ['deer', 'cat']), () => Q.run(feet('dog')), () => Q.fresh(feet('dog'), D), () => Q.away(feet('dog'))][i % 4](),
  cow: (i, D) => [() => Q.which('cow', ['horse', 'deer']), () => Q.rider(), () => Q.fresh(feet('cow', { herd: true, kind: 'cow' }), D), () => Q.many('cow')][i % 4](),
  child: (i, D) => [() => Q.which('child', ['man', 'dog']), () => Q.fresh(feet('child'), D), () => Q.away(feet('child', { gap: 20 }))][i % 3](),
  runaway: (i, D) => [() => Q.which('man', ['shod', 'horse']), () => Q.alone('man'), () => Q.fresh(feet('man'), D)][i % 3](),
  men: (i, D) => [() => Q.many('man'), () => Q.fresh(feet('man', { two: true }), D), () => Q.away(feet('man', { two: true }))][i % 3](),
  lone: (i, D) => [() => Q.alone('man'), () => Q.run(feet('man')), () => Q.fresh(feet('man'), D)][i % 3](),
  mace: (i, D) => [() => Q.mace(), () => Q.fresh({ art: 'furrow' }, D), () => Q.away({ art: 'furrow' })][i % 3](),
  ruts: (i, D, p) => { const t = /chariot/.test(p.trail || '') ? CHARIOT : CART; return [() => (t === CART ? { q: 'q_oxcart', ok: 'k_oxcart', cards: [CART, { ...CHARIOT, no: 'k_chariot' }, { ...feet('cow', { herd: true }), no: 'k_cow' }] } : { q: 'q_chariot', ok: 'k_chariot', cards: [CHARIOT, { ...CART, no: 'k_oxcart' }, { ...feet('horse', { two: true }), no: 'k_horse' }] }), () => (t === CART ? Q.heavy(t) : Q.fresh(t, D)), () => (t === CART ? Q.fresh(t, D) : Q.away(t))][i % 3](); },
  step: (i) => Q.step(i), ford: () => Q.ford(), voice: () => Q.voice(), field: (i) => Q.field(i),
  check: (i, D, p, r) => (p.task === 'find_loose_pin' || p.variant === 'pre_race_check' ? [() => Q.pin(D), () => Q.spoke(i, r), () => Q.pin(Math.min(4, D + 1))] : [() => Q.pin(D), () => Q.strap(), () => Q.spoke(i, r)])[i % 3](),
};
const GROUNDS = { ford: 'mud', child: 'night', lone: 'night', men: 'sand', runaway: 'sand', step: 'mud', doe: 'dust', mace: 'dust' };

export class Pick {
  constructor(G, part) {
    this.G = G; this.theme = part.theme; this.t = 0; const D = clamp(Math.round(G.D), 0, 4);
    const Z = THEMES[part.theme](G.mg.round, D, G.mg.params, G.rnd); this.q = Z.q; this.okKey = Z.ok; const n = Z.cards.length;
    const order = Z.cards.map((x, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(G.rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const seed = Math.floor(G.rnd() * 1e6); this.cards = order.map((i, k) => ({ ...Z.cards[i], right: i === 0, ground: Z.ground || GROUNDS[part.theme], place: k, seed: seed + k * 101 })); this.right = this.cards.findIndex((x) => x.right); this.chosen = null; this.said = 0;
  }
  get hint() { return this.q; }
  buttons() { return this.cards.map((x, k) => ({ k, card: true })); }
  step(dt) { this.t += dt; if (this.theme === 'voice' && this.chosen === null && this.t > this.said) { this.said = this.t + 2.1; this.G.snd('call_trader', { gain: 0.35, rate: 0.8, pan: [-0.9, 0, 0.9][this.right] }); } }
  down() {} up() {}
  choose(k) {
    if (this.chosen !== null || !this.cards[k]) return; this.chosen = k; const x = this.cards[k]; if (x.art === 'ford') for (const y of this.cards) y.pole = 1;
    this.G.snd(x.right ? 'ui_confirm' : 'ui_back', { gain: 0.5 }); this.G.over(x.right, x.right ? this.okKey : x.no);
  }
  bot(bad) { if (this.chosen === null && this.t > 0.3) this.choose(bad ? (this.right + 1) % this.cards.length : this.right); }
  mark(k) { return this.chosen === null ? '' : k === this.right ? 'ok' : k === this.chosen ? 'bad' : 'dim'; }
  drawCard(c, k) { card(c, this.cards[k], this.t); }
  moves(k) { return MOVES.has(this.cards[k].art); }
}
Pick.CARD = [CW, CH];
