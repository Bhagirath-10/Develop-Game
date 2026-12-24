// What a foe is, by the words of his ids and his model: the one place that says it.  Whole words only: with pieces of words a
// standard-bearer was a bear, a groom (ashvapala) a rider and the foot guards of an elephant beasts.  The first line that fits
// counts; `not`: a word beside it that makes it something else (an elephant's foot guard is no elephant, who hunts a driver no bowman).
// test_openworld.mjs prints every foe of every mission with his kind and fails when one is not in its list.
const set = (s) => new Set(s.split(' '));
const KINDS = [
  ['beast', set('leopard tiger boar wolf bear elephant bull snake crocodile mugger jackal lion'), set('foot guard driver mahout bearer')],
  ['rider', set('rider horseman horsemen cavalry outrider sadi'), set('')],
  ['archer', set('archer bow bowman hunter huntsman dhanvin kirata'), set('slave driver')],
  ['champion', set('jarasandha kichaka champion wrestler malla chief captain leader commander senapati giant rakshasa hidimba baka kirmira nayaka sardar'), set('kinsman clan son')],
  ['soldier', set('soldier guard foot footman footmen warrior jailer sentry shield watch watcher watchman sainik spear spearman lookout gate loyalist scout men pursuer upakichaka gandharva trigarta horsethief'), set('')],
];
export const LEADER = set('leader captain chief commander senapati nayaka sardar head');
// the words of a name, each without its plural s
export const words = (...ids) => ids.filter(Boolean).join(' ').toLowerCase().split(/[^a-z]+/).filter(Boolean).map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
const has = (W, S) => W.some((w) => S.has(w));
// the kind these words name, or null (tactics.js then asks who he is: a named man of the epic is a champion, anybody else a bandit)
export function foeKind(...ids) {
  const W = words(...ids);
  if (W.includes('job') && W.includes('dasyu') && !W.includes('guard')) return 'champion';      // the wanted man of the bounty; other dasyus are robbers
  const k = KINDS.find(([, is, not]) => has(W, is) && !has(W, not)); return k ? k[0] : null;
}
export const isLeader = (...ids) => has(words(...ids), LEADER);
