// The acts of the mission's people (acting.js): for each act id of acting_rules.js the clip of people.js it plays
// (talk, sit_cross, bow_draw/hold/release, carry ...), the pose of body.js laid over it (held, or keyframes looping
// every `period` seconds), how he is on the ground (kneel, on his heels, lying), the head's tilt, the props in his
// hands and how they are held (`orient`: the prop's up and forward in his own frame [right, up, forward], for things
// held upright: a bow, a spear, a staff, a torch, a broom).
//   walk: the act goes on while he walks (else he walks plainly and takes it up again when he stops)
import { MOVES } from './player/body.js';

const A = (u, f, w = 1) => [...u, ...f, w];
const mir = (a) => [-a[0], a[1], a[2], -a[3], a[4], a[5], a[6]];
const both = (a) => ({ armR: a, armL: mir(a) });

// ---- held poses
const HIPS = both(A([0.6, -0.72, -0.2], [-0.6, -0.5, 0.45]));                 // hands on the hips
const BEHIND = both(A([0.3, -0.86, -0.4], [-0.85, -0.45, -0.27]));               // hands behind the back, one in the other at the belt (they stood 25 cm off it, under the shoulder blades)
const FOLDED = both(A([0.2, -0.9, 0.35], [-0.75, -0.1, 0.6]));                // hands folded low before him
const NAMASTE = MOVES.namaste;
const GIVE = both(A([0.2, -0.5, 0.85], [0.05, -0.05, 1]));
const KNEEL_LEGS = [0, -1, 0.12, 0, -0.12, -1, 1];
const HEELS_LEGS = [0, -0.35, 0.94, 0, -0.25, -1, 1];
const ON_THIGHS = both(A([0.15, -0.85, 0.5], [0.05, -0.4, 0.9], 0.8));
const WEEP = { ...both(A([0.2, -0.45, 0.85], [-0.35, 0.85, 0.25])), spine: [0, 0.4, 0] };
const TALK_A = { armR: A([0.25, -0.85, 0.45], [0.15, 0.15, 1], 0.55) };
const TALK_B = { armR: A([0.3, -0.8, 0.5], [0.5, 0.25, 0.85], 0.55), armL: mir(A([0.25, -0.85, 0.4], [0.1, 0.1, 1], 0.45)) };
const POINT = { armR: A([0.15, 0.1, 1], [0.08, 0.12, 1]), spine: [-0.1, 0, 0] };
const SPEAR_UP = { armR: A([0.32, -0.85, 0.3], [0.02, 0.35, 0.95]) };
const STAFF = { armR: A([0.3, -0.75, 0.5], [0.05, 0.25, 0.95]) };
const COWER = { ...both(A([0.4, 0.45, 0.8], [0.15, 0.95, 0.25])), spine: [0, 0.45, 0] };
const BOUND = { ...both(A([0.2, -0.85, -0.45], [-0.7, -0.25, -0.65])), spine: [0, 0.25, 0] };
const HELD = { armL: A([-0.95, -0.15, 0.2], [-0.98, -0.12, 0.12]), armR: A([0.35, -0.7, 0.5], [-0.3, 0.75, 0.55]), spine: [0.1, 0.05, -0.22] };
const k = (period, ...keys) => ({ keys, period });

export const ACTS = {
  idle: {},
  talk: { clip: 'talk', pose: k(3.2, [0, TALK_A], [0.5, TALK_B], [1, TALK_A]) },
  listen: { head: 0.08 },
  nod: { head: 0.1, nod: true },
  point: { clip: 'talk', pose: POINT },
  beckon: { clip: 'talk', pose: k(1.0, [0, { armR: A([0.3, -0.25, 0.9], [0, 0.9, 0.45]) }], [0.5, { armR: A([0.3, -0.25, 0.9], [-0.1, 0.3, 0.95]) }], [1, { armR: A([0.3, -0.25, 0.9], [0, 0.9, 0.45]) }]) },
  stop: { clip: 'talk', pose: { armR: A([0.2, 0.05, 1], [0, 0.75, 0.65]) } },
  give: { pose: GIVE },
  receive: { pose: GIVE },
  namaste: { pose: NAMASTE, head: 0.15 },
  bow_head: { pose: { ...NAMASTE, spine: [0, 0.55, 0] }, head: 0.3 },
  touch_feet: { pose: { ...both(A([0.2, -0.55, 0.8], [0.05, -0.95, 0.3])), spine: [0, 1.15, 0], legs: [0, -0.9, 0.4, 0, -1, -0.1, 0.6] }, head: 0.2 },
  bless: { pose: MOVES.bless },
  vow: { clip: 'talk', pose: { armR: A([0.35, 0.6, 0.7], [0.1, 1, 0.1]) } },
  wave: { pose: k(1.0, [0, { armR: A([0.55, 0.8, 0.2], [0.75, 0.65, 0.05]) }], [0.5, { armR: A([0.55, 0.8, 0.2], [0.05, 1, 0.1]) }], [1, { armR: A([0.55, 0.8, 0.2], [0.75, 0.65, 0.05]) }]) },
  cheer: { pose: k(1.2, [0, both(A([0.45, 0.85, 0.2], [0.25, 1, 0]))], [0.5, both(A([0.5, 0.45, 0.45], [0.3, 0.9, 0.3]))], [1, both(A([0.45, 0.85, 0.2], [0.25, 1, 0]))]) },
  laugh: { pose: k(0.7, [0, { ...both(A([0.35, -0.8, 0.45], [-0.7, 0.05, 0.7])), spine: [0, -0.12, 0] }], [0.5, { ...both(A([0.35, -0.8, 0.45], [-0.7, 0.05, 0.7])), spine: [0, 0.18, 0] }], [1, { ...both(A([0.35, -0.8, 0.45], [-0.7, 0.05, 0.7])), spine: [0, -0.12, 0] }]) },
  weep: { pose: k(0.9, [0, WEEP], [0.5, { ...WEEP, spine: [0.05, 0.48, 0] }], [1, WEEP]), head: 0.4 },
  mourn: { pose: k(4, [0, { ...FOLDED, spine: [0, 0.3, 0] }], [0.5, { ...WEEP, spine: [0, 0.45, 0] }], [1, { ...FOLDED, spine: [0, 0.3, 0] }]), head: 0.45 },
  sad: { pose: { armR: A([0.25, -0.85, 0.45], [-0.75, 0.5, 0.35]), spine: [0, 0.15, 0] }, head: 0.3 },
  afraid: { pose: { ...MOVES.stepBack, spine: [0, -0.15, 0] } },
  cower: { pose: { ...COWER, legs: HEELS_LEGS }, ground: 'heels' },
  flee: { pose: both(A([0.35, 0.4, 0.85], [0, 0.95, 0.25], 0.75)), walk: true },
  angry: { clip: 'talk', pose: k(0.7, [0, { armR: A([0.35, -0.35, 0.85], [0, 0.9, 0.4]), spine: [0, 0.1, 0] }], [0.5, { armR: A([0.35, -0.35, 0.85], [0, 0.25, 0.95]), spine: [0, 0.14, 0] }], [1, { armR: A([0.35, -0.35, 0.85], [0, 0.9, 0.4]), spine: [0, 0.1, 0] }]) },
  stern: { clip: 'talk', pose: k(1.4, [0, { armR: A([0.25, -0.5, 0.85], [0, 0.75, 0.65]), armL: HIPS.armL }], [0.5, { armR: A([0.25, -0.5, 0.85], [0.15, 0.65, 0.7]), armL: HIPS.armL }], [1, { armR: A([0.25, -0.5, 0.85], [0, 0.75, 0.65]), armL: HIPS.armL }]) },
  proud: { clip: 'talk', pose: { ...HIPS, spine: [0, -0.1, 0] } },
  urgent: { clip: 'talk', pose: k(1.6, [0, POINT], [0.45, POINT], [0.55, { armR: A([0.3, -0.25, 0.9], [0, 0.9, 0.45]) }], [1, POINT]) },
  think: { pose: { armR: A([0.25, -0.7, 0.6], [-0.35, 0.9, 0.15]), armL: A([-0.15, -0.85, 0.45], [0.85, 0.15, 0.45]) }, head: 0.15 },
  embrace: { pose: both(A([0.45, -0.25, 0.85], [-0.85, 0.05, 0.5])) },
  kneel: { pose: { ...ON_THIGHS, legs: KNEEL_LEGS }, ground: 'kneel' },
  sit: { clip: 'sit_cross', ground: 'sit' },
  // (for the figures of onlookers.js: one with his hand at the plate, one with it at his mouth)
  eat: { clip: 'sit_cross', ground: 'sit', pose: k(2.4, [0, { armR: A([0.2, -0.7, 0.65], [0.05, -0.5, 0.85]), spine: [0, 0.3, 0] }], [1, { armR: A([0.35, -0.55, 0.6], [-0.4, 0.85, 0.2]), spine: [0, 0.12, 0] }]) },
  lie: { ground: 'lie' },
  sleep: { ground: 'lie' },
  dead: { ground: 'lie', still: true },
  wounded: { pose: k(3, [0, { armL: A([-0.2, -0.85, 0.45], [0.75, 0.1, 0.65]), armR: A([0.3, -0.9, 0.2], [0.1, -0.9, 0.3], 0.8), spine: [0.1, 0.35, 0.15], legs: HEELS_LEGS }],
    [0.5, { armL: A([-0.2, -0.85, 0.45], [0.75, 0.1, 0.65]), armR: A([0.3, -0.9, 0.2], [0.1, -0.9, 0.3], 0.8), spine: [0.12, 0.45, 0.15], legs: HEELS_LEGS }], [1, { armL: A([-0.2, -0.85, 0.45], [0.75, 0.1, 0.65]), armR: A([0.3, -0.9, 0.2], [0.1, -0.9, 0.3], 0.8), spine: [0.1, 0.35, 0.15], legs: HEELS_LEGS }]), ground: 'heels', head: 0.25 },
  bound: { pose: { ...BOUND, legs: KNEEL_LEGS }, ground: 'kneel', head: 0.4 },
  pray: { pose: { ...NAMASTE, spine: [0, 0.2, 0] }, head: 0.25 },
  pray_fire: { clip: 'sit_cross', ground: 'sit', pose: k(5, [0, NAMASTE], [0.45, NAMASTE], [0.6, { armR: A([0.25, -0.6, 0.75], [0, -0.3, 0.95]), spine: [0, 0.2, 0] }], [0.8, NAMASTE], [1, NAMASTE]), head: 0.2, props: { front: 'hearth' } },
  teach: { pose: BEHIND },
  stately: { pose: { ...BEHIND, spine: [0, -0.05, 0] } },
  attend: { pose: FOLDED, head: 0.12 },
  shoot_bow: { cycle: [['bow_draw', 1.1], ['bow_hold', 1.3], ['bow_release', 0.7], [null, 2.2]], props: { L: 'bow' }, orient: { L: [[0, 1, 0.05], [0, 0, 1]] } },
  aim_bow: { clip: 'bow_hold', props: { L: 'bow' }, orient: { L: [[0, 1, 0.05], [0, 0, 1]] } },
  hold_bow: { pose: { armL: A([-0.3, -0.85, 0.4], [0.05, -0.3, 0.95], 0.8) }, props: { L: 'bow' }, orient: { L: [[0.05, 1, 0.1], [0, 0, 1]] }, walk: true },
  fight: { pose: MOVES.readyBlade, props: { R: 'sword' }, blade: true, walk: true },
  hold_weapon: { pose: { armR: A([0.2, -0.9, 0.3], [0.1, -0.5, 0.85], 0.7), blade: [0.1, -0.35, 0.95, 1] }, props: { R: 'sword' }, blade: true, walk: true },
  spear_guard: { pose: SPEAR_UP, props: { R: 'spear' }, orient: { R: [[0.02, 1, 0.04], [0, 0, 1]] }, walk: true },
  hold_torch: { pose: { armR: A([0.35, -0.25, 0.9], [0.1, 0.85, 0.5]) }, props: { R: 'torch' }, orient: { R: [[0, 1, 0.1], [0, 0, 1]] }, walk: true },
  drum: { pose: k(0.5, [0, { armR: A([0.3, -0.7, 0.6], [-0.2, 0.05, 1]), armL: mir(A([0.3, -0.7, 0.6], [-0.2, -0.4, 0.9])) }], [0.5, { armR: A([0.3, -0.7, 0.6], [-0.2, -0.4, 0.9]), armL: mir(A([0.3, -0.7, 0.6], [-0.2, 0.05, 1])) }], [1, { armR: A([0.3, -0.7, 0.6], [-0.2, 0.05, 1]), armL: mir(A([0.3, -0.7, 0.6], [-0.2, -0.4, 0.9])) }]), props: { front: 'drum' } },
  conch: { pose: { armR: A([0.3, -0.4, 0.85], [-0.45, 0.85, 0.25]), spine: [0, -0.15, 0] }, props: { R: 'conch' } },
  dance: { pose: k(1.6, [0, { armR: A([0.7, 0.6, 0.2], [0.3, 0.9, 0.2]), armL: mir(A([0.6, -0.6, 0.4], [0.4, -0.2, 0.9])), spine: [0.25, 0, 0.12] }],
    [0.5, { armL: mir(A([0.7, 0.6, 0.2], [0.3, 0.9, 0.2])), armR: A([0.6, -0.6, 0.4], [0.4, -0.2, 0.9]), spine: [-0.25, 0, -0.12] }], [1, { armR: A([0.7, 0.6, 0.2], [0.3, 0.9, 0.2]), armL: mir(A([0.6, -0.6, 0.4], [0.4, -0.2, 0.9])), spine: [0.25, 0, 0.12] }]) },
  wrestle: { pose: k(2, [0, { ...both(A([0.4, -0.35, 0.85], [-0.1, 0.2, 1])), spine: [0.1, 0.45, 0], legs: [0.15, -0.95, 0.25, 0, -1, -0.15, 0.6] }], [0.5, { ...both(A([0.4, -0.35, 0.85], [-0.1, 0.2, 1])), spine: [-0.1, 0.45, 0], legs: [0.15, -0.95, 0.25, 0, -1, -0.15, 0.6] }], [1, { ...both(A([0.4, -0.35, 0.85], [-0.1, 0.2, 1])), spine: [0.1, 0.45, 0], legs: [0.15, -0.95, 0.25, 0, -1, -0.15, 0.6] }]) },
  carry: { clip: 'carry', props: { front: 'bundle' }, walk: true },
  carry_pot: { pose: { armL: A([-0.45, 0.75, 0.2], [0.55, 0.8, -0.1]) }, props: { head: 'pot' }, walk: true },
  hammer: { pose: k(0.9, [0, { armR: A([0.3, -0.3, 0.9], [0, 0.85, 0.5]), armL: A([-0.2, -0.75, 0.6], [0.2, -0.4, 0.9], 0.8), spine: [0, 0.3, 0] }],
    [0.25, { armR: A([0.25, -0.65, 0.7], [0, -0.6, 0.8]), armL: A([-0.2, -0.75, 0.6], [0.2, -0.4, 0.9], 0.8), spine: [0, 0.38, 0] }], [1, { armR: A([0.3, -0.3, 0.9], [0, 0.85, 0.5]), armL: A([-0.2, -0.75, 0.6], [0.2, -0.4, 0.9], 0.8), spine: [0, 0.3, 0] }]),
    props: { R: 'hammer', front: 'anvil' }, strike: 0.25 },
  sweep: { pose: k(1.3, [0, { armR: A([0.3, -0.75, 0.6], [0.45, -0.7, 0.55]), armL: A([0.05, -0.55, 0.8], [0.35, -0.6, 0.7]), spine: [-0.15, 0.55, 0] }],
    [0.5, { armR: A([0.0, -0.8, 0.6], [-0.4, -0.7, 0.6]), armL: A([-0.15, -0.55, 0.8], [-0.4, -0.6, 0.7]), spine: [0.15, 0.55, 0] }], [1, { armR: A([0.3, -0.75, 0.6], [0.45, -0.7, 0.55]), armL: A([0.05, -0.55, 0.8], [0.35, -0.6, 0.7]), spine: [-0.15, 0.55, 0] }]),
    props: { R: 'broom' }, orient: { R: [[0, 0.75, -0.6], [0, 0.6, 0.75]] }, sway: 0.35 },
  draw_water: { pose: k(1.4, [0, { armR: A([0.2, 0.2, 0.95], [0, 0.6, 0.8]), armL: mir(A([0.2, -0.6, 0.75], [0, -0.3, 0.95])), spine: [0, 0.25, 0] }],
    [0.5, { armL: mir(A([0.2, 0.2, 0.95], [0, 0.6, 0.8])), armR: A([0.2, -0.6, 0.75], [0, -0.3, 0.95]), spine: [0, 0.3, 0] }], [1, { armR: A([0.2, 0.2, 0.95], [0, 0.6, 0.8]), armL: mir(A([0.2, -0.6, 0.75], [0, -0.3, 0.95])), spine: [0, 0.25, 0] }]), props: { front: 'pots' } },
  sell: { clip: 'talk', pose: k(5, [0, TALK_A], [0.2, GIVE], [0.45, GIVE], [0.6, { armR: A([0.3, -0.25, 0.9], [0, 0.9, 0.45]) }], [0.75, TALK_B], [1, TALK_A]), props: { front: 'basket' } },
  herd: { pose: k(6, [0, STAFF], [0.4, STAFF], [0.5, { armR: A([0.4, 0.5, 0.75], [0.2, 0.9, 0.3]) }], [0.6, STAFF], [1, STAFF]), props: { R: 'staff' }, orient: { R: [[0.05, 1, 0.15], [0, -0.15, 1]] }, walk: true },
  wash: { pose: k(0.9, [0, { ...both(A([0.3, 0.2, 0.9], [0, 0.8, 0.5])), spine: [0, 0.7, 0] }], [0.5, { ...both(A([0.3, -0.5, 0.8], [0, -0.6, 0.8])), spine: [0, 0.75, 0] }], [1, { ...both(A([0.3, 0.2, 0.9], [0, 0.8, 0.5])), spine: [0, 0.7, 0] }]), props: { R: 'cloth' } },
  row: { pose: k(2.2, [0, { armR: A([0.3, 0.4, 0.85], [0, 0.8, 0.5]), armL: A([0.1, 0.1, 0.95], [0.1, 0.6, 0.8]), spine: [0, 0.1, 0] }],
    [0.5, { armR: A([0.4, -0.7, 0.3], [0.1, -0.8, -0.5]), armL: A([0.2, -0.5, 0.8], [0.2, -0.7, 0.6]), spine: [0, 0.45, 0] }], [1, { armR: A([0.3, 0.4, 0.85], [0, 0.8, 0.5]), armL: A([0.1, 0.1, 0.95], [0.1, 0.6, 0.8]), spine: [0, 0.1, 0] }]),
    props: { R: 'pole' }, orient: { R: [[0.15, 0.9, -0.4], [0, 0.4, 0.9]] } },
  cook: { clip: 'sit_cross', ground: 'sit', pose: k(1.6, [0, { armR: A([0.2, -0.7, 0.65], [0.3, -0.6, 0.75]) }], [0.5, { armR: A([0.2, -0.7, 0.65], [-0.3, -0.6, 0.75]) }], [1, { armR: A([0.2, -0.7, 0.65], [0.3, -0.6, 0.75]) }]), props: { front: 'pots' } },
  play: { pose: k(1.0, [0, both(A([0.5, 0.6, 0.4], [0.4, 0.9, 0.1]))], [0.5, both(A([0.6, -0.3, 0.5], [0.5, 0.2, 0.8]))], [1, both(A([0.5, 0.6, 0.4], [0.4, 0.9, 0.1]))]), hop: true },
  read_scroll: { pose: both(A([0.2, -0.6, 0.75], [-0.15, 0.35, 0.9])), props: { R: 'scroll' }, orient: { R: [[1, 0, 0], [0, 0.5, 0.85]] }, head: 0.3 },
  tend: { pose: { ...both(A([0.25, -0.6, 0.75], [0, -0.75, 0.65])), spine: [0, 0.4, 0], legs: HEELS_LEGS }, ground: 'heels', head: 0.3 },
  proclaim: { clip: 'talk', pose: k(3, [0, { armR: A([0.4, 0.6, 0.7], [0.3, 0.9, 0.3]) }], [0.5, { armR: A([0.45, 0.4, 0.8], [0.5, 0.75, 0.4]) }], [1, { armR: A([0.4, 0.6, 0.7], [0.3, 0.9, 0.3]) }]) },
  ride: { pose: MOVES.ride, walk: true },
  drive: { pose: MOVES.drive, walk: true },
  // held by the arm (his left, by the one who stands there: a line's acts with side), leaning away from him; and the one who grips
  held: { pose: k(1.1, [0, HELD], [0.5, { ...HELD, spine: [0.12, -0.02, -0.3] }], [1, HELD]), head: 0.05 },
  grip: { pose: { armR: A([0.18, -0.42, 0.9], [-0.05, -0.02, 1]), spine: [0.18, 0.1, 0] } },
  // at the dice: his fist on the board; the fist opened, and a nut lies in it
  fist: { clip: 'sit_cross', ground: 'sit', pose: { armL: mir(A([0.16, -0.72, 0.62], [-0.12, -0.2, 0.97])), spine: [0, 0.2, 0] }, hands: { L: { curl: 1, palm: -1 } } },
  palm: { clip: 'sit_cross', ground: 'sit', pose: { armL: mir(A([0.16, -0.72, 0.62], [-0.12, -0.14, 0.98])), spine: [0, 0.12, 0] }, hands: { L: { curl: 0, palm: 1 } }, props: { L: 'nut' }, lies: 'L' },
};
// how far each ground act drops the body (m for a body of 1.75 m)
export const DROP = { kneel: 0.45, heels: 0.62, sit: 0 };
// the hero's own gesture in a cutscene line (hero.js gesture: one held pose of body.js MOVES)
for (const [id, a] of Object.entries(ACTS)) {
  const p = a.pose; if (!p || a.ground || a.props) continue;
  MOVES['act_' + id] = p.keys ? p.keys[Math.floor(p.keys.length / 2)][1] : p;
}
globalThis.__ACTS = ACTS;
