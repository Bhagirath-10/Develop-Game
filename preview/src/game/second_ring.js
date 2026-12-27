// The people of a mission stand on a ring of 2.2 m round their place, a third of a turn apart: the 4th came down on the 1st, the 5th
// on the 2nd, and as a scene began one saw a king with two faces.  Whoever finds his place free gets it, to the centimetre as before.
// Whoever would stand in another goes into the gaps of the same ring, then to a wider one, only as wide as is needed: never through a
// wall, up on a step, into the hero, or away from where he was wanted (a small room, a narrow lane).
const IN_ANOTHER = 0.6, APART = 1.2, RING = 2.2, FIRST = 0.7, THIRD = 2 * Math.PI / 3;
const WIDER = [[3.6, 12], [5, 18]];          // (radius, places on it; 18 + 12 people more than the first six)
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// how near the nearest one is who stands at p, or is on his way there (but: not counted)
export function nearest(g, p, hero = false, but = null) {
  let m = Infinity; for (const n of g.npcs.values()) {
    if (n.gone || n === but) continue; m = Math.min(m, d2(n.pos, p));
    const T = n.task === 'walk_to' && n.taskArgs; if (T && T.x_km != null && g.kmToF0) m = Math.min(m, d2(g.kmToF0({ x: T.x_km, y: T.y_km }), p));
  }
  return hero ? Math.min(m, d2(g.heroF0(), p)) : m;
}
function* places() {
  for (let i = 0; i < 3; i++) yield [RING, FIRST + THIRD * (i + 0.5)];
  for (let i = 0; i < 3; i++) yield [RING, FIRST + THIRD * i];
  for (const [r, n] of WIDER) for (let i = 0; i < n; i++) yield [r, FIRST + (2 * Math.PI * (i + 0.5)) / n];
}
// the same places ring by ring
export const rings = () => { const L = []; for (const q of places()) { const last = L[L.length - 1]; if (last && last[0][0] === q[0]) last.push(q); else L.push([q]); } return L; };
// p: where he comes down today; set(v): a wanted spot -> the free ground there (game.js slotFor)
export function besideOthers(g, base, p, set) {
  if (!g.npcs || nearest(g, p) >= IN_ANOTHER) return p;
  const ways = g.sys && g.sys.ways, from = g.onGround(base.clone()), y = from.y;
  for (const [r, a] of places()) {
    const want = base.clone(); want.x += Math.sin(a) * r; want.z += Math.cos(a) * r; if (nearest(g, want, true) < APART) continue;
    const q = set(want.clone()); if (d2(q, want) > 1 || Math.abs(q.y - y) > 0.6 || nearest(g, q, true) < APART || (ways && !ways.clear(from, q, 0.25))) continue;
    return q;
  }
  return p;
}
