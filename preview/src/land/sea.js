// The sea at Dwaraka, its shore, islands and log bridges (plan 27, 5.7; package M8).  Empty: no sea yet.
// Used in the page and in the land worker: no three.js here.
// planSea(spec, regions, locs): once, at the end of makeSpec (spec.js): new water, fords, bridges of the plan.
export function planSea() {}
// makeSea(spec) -> null (none), or { lower(x, y, h, o) -> h }: asked in LandFn.sample (height.js) after the rivers and before the spits
// of earth that lead to a place in the water.  o.sand, o.wet may be set.
export function makeSea() { return null; }
// the part that is drawn (land/parts.js): null, or { update(f), bump(p, pad), ... }
export function make() { return null; }
