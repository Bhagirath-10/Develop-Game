// Which beasts of the streets are drawn (src/life.js NearAnimals): the `max` nearest ones.  One that is drawn already and that
// the player sees keeps its place, or a nearer one that comes into the count made it vanish in the middle of the picture (a hen
// 54 m off, a cow at 40).  It goes when it is outside the picture, or so small there that nobody sees it go.
//   near: [{ key, t: { id }, d2 }] the nearest first; live: has(key); inView(n): is it in the picture
const HIGH = { chicken: 0.4, dog: 0.6, goat: 0.8, calf: 1.0 }, SEEN = 0.008;          // height by distance: 3 points of a phone's picture of 360
export const smallBeast = (id, m) => (HIGH[id] || 1.3) / Math.max(m, 0.1) < SEEN;
export function beastsDrawn(near, live, max, inView) {
  const keep = near.slice(0, max), stay = near.slice(max).filter((n) => live.has(n.key) && !smallBeast(n.t.id, Math.sqrt(n.d2)) && inView(n));
  // (a few more than max for a while; past that the new ones wait, the farthest first)
  let over = stay.length - Math.ceil(max / 3); for (let i = keep.length - 1; i >= 0 && over > 0; i--) if (!live.has(keep[i].key)) { keep.splice(i, 1); over--; }
  return new Map([...keep, ...stay].map((n) => [n.key, n]));
}
