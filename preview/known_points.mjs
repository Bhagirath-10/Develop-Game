// The places where the picture is heavier than the rule allows and which were accepted for this release, each by its name and the phone's step, with a limit of its own: the number that was
// measured last and 5 % more, or the common rule where that is wider.  A test that finds one says "KNOWN POINT, NOT REPAIRED" and is not red for it.  Every other place keeps the old limit, and a known one that grows past its own is red.
//   measured: [draws, thousands of triangles], and where.  A street has walks: the heaviest of every whole walk there is of it (the people walk differently each time); its limit is the highest of
//   them and 5 %, and never over CAP triangles (or the line's own cap).  To repair one is to take its line out.  Checked without a browser: node test_known_points.mjs
export const KNOWN = [
  { test: 'folk_draws', name: 'ch06_a_bride_comes_to_hastinapura/arrival', step: '0', measured: [121, 583], they_add: [4, 51], from: '31 Dec 2026, the draws (151 before the houses were one draw; 101 to 121 in five runs now); the triangles as on 30 Dec: 478 to 535 in four of the five, but 627 when the camera has six of the great in full close by, 70 each, and that stays red' },
  { test: 'scene_bodies', name: 'ch10_the_jackal_in_the_fire_house/the_boons', step: '0', measured: [108, 502], from: '25 Dec 2026, the houses come back while the camera glides, about half a second' },
  { test: 'scene_bodies', name: 'ch18_the_white_horse/release', step: '0', measured: [106, 477], from: '25 Dec 2026, late in the first shot, one picture' },
  { test: 'street_run', name: 'west gate', step: '0', walks: [[154, 587]], cap: 600, from: '26 Dec 2026, two pictures of sixteen, at 42 and 47 s: a chariot and ox carts in the lane between the shops' },
  { test: 'street_run', name: 'royal road', step: '0', walks: [[137, 525], [148, 524], [142, 539], [133, 535], [144, 530], [142, 576], [143, 541], [134, 593], [133, 532], [134, 541], [147, 530]], cap: 600, from: '26 Dec 2026; 593 at 91 m, where two passers-by in full can stand beside the camera' },
  { test: 'street_run', name: "Sura's house", step: '0', walks: [[147, 523], [148, 506], [148, 520], [147, 531]], from: '26 Dec 2026, beside the market' },
  { test: 'street_run', name: "Sura's house", step: '1', walks: [[124, 386]], from: '26 Dec 2026, too many pieces, not too many triangles' },
];
// Who speaks may be a light body in the very first picture of this one shot, if the second shows the whole one (what is made for a new place is not always ready in the first picture).
export const SPEAKERS = [0, 1].map((step) => ({ test: 'scene_bodies', name: 'ch10_the_doorkeeper/the_question', step: String(step), shot: 1, who: 'draupadi', from: '25 Dec 2026, in three of five runs' }));
export const knownSpeaker = (test, name, step, shot, who, whole_in_second, list = SPEAKERS) => !!whole_in_second && list.some((x) => x.test === test && x.name === name && x.step === String(step) && x.shot === shot && x.who === who);
// Two bodies that touch in one stage of a mission: these two, there, no deeper and no longer than was measured and 5 %.
export const TOUCHES = [['npc_o_bhadra', 'npc_o_kshema'], ['npc_o_kshema', 'npc_ashvatthama'], ['npc_o_bhadra', 'npc_ashvatthama']].map((who) => ({ test: 'solid', name: 'ch03_the_new_border/to_city', type: 'person/person', who, cm: 13.8, s: 1.3, from: '26 Dec 2026, in three of four runs, now these two, now those: the three who follow him close up at the city gate as he stops and turns, and change places in their row' }));
export const knownTouch = (test, name, e, list = TOUCHES) => list.some((x) => x.test === test && x.name === name && x.type === e.type && x.who.slice().sort().join() === (e.names || []).slice().sort().join() && e.cm <= x.cm * 1.05 && e.s <= x.s * 1.05);
export const CAP = 560;
// The common rule for the worst picture, [draws, thousands of triangles].  A known point's own limit is never tighter than it, in neither of the two numbers: Sura's house at step 1 has too many
// pieces, and may have as many triangles as any street without a name (its own 406 was red for a weight that is allowed everywhere else).
export const common = (test, step) => (test !== 'street_run' ? [99, 495] : String(step) === '0' ? [105, 495] : [99, 450]);
const more = (a) => a.map((x) => Math.ceil(x * 1.05 - 1e-9)), top = (k) => (k.walks ? [0, 1].map((i) => Math.max(...k.walks.map((w) => w[i]))) : k.measured);
export const own = (test, name, step, list = KNOWN) => { const k = list.find((x) => x.test === test && x.name === name && x.step === String(step)); if (!k) return null; const measured = top(k), most = more(measured); if (k.walks) most[1] = Math.min(most[1], k.cap || CAP); common(test, step).forEach((c, i) => { most[i] = Math.max(most[i], c); }); return { ...k, measured, most, most_added: k.they_add && more(k.they_add) }; };
const within = (a, most) => a[0] <= most[0] && a[1] <= most[1];
/** Whether these [draws, thousands of triangles] are a known point's and no heavier than its own limit (and what the people in question add, where that is asked). */
export function known(test, name, step, now, added = null, list = KNOWN) { const k = own(test, name, step, list); return !!k && within(now, k.most) && (!added || !!k.most_added && within(added, k.most_added)); }
export const tellKnown = (test, name, step, now, list = KNOWN) => { const k = own(test, name, step, list); console.log(`KNOWN POINT, NOT REPAIRED: ${name}, step ${step}: ${now.join(' / ')},000 (its own limit ${k.most.join(' / ')},000; measured ${k.measured.join(' / ')},000${k.walks ? `, the highest of ${k.walks.length} walks` : ''}, ${k.from})`); };
// A shot of a scene, picture by picture ({ k: the picture's number in the shot from 1, info: [pieces, thousands of triangles], wait: the look behind the walls is still to come }).
// It is weighed when it has settled: from the fifth picture, or from the one in which the houses behind the walls have gone; from the eleventh in any case.  (After a shot of a picture or two the game takes that look later, on purpose.)
export function weighed(L) {
  const heavy = ([d, t]) => d > 105 || t > 495 || d > 99 && t > 450, calm = L.filter((r) => r.k > 10 || r.k > 4 && !r.wait), worst = [0, 1].map((i) => Math.max(...calm.map((r) => r.info[i]), 0));
  return { calm, worst, red: calm.some((r) => heavy(r.info)), few: worst[0] > 99, first: L.filter((r) => !calm.includes(r) && (r.info[0] > 99 || r.info[1] > 495)) };
}
