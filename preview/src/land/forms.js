// The hills, ridges, gorges and passes of the land (plan 27, 5.2; package M5; docs/design/27/landforms.json).  Empty: no hill yet.
// Used in the page and in the land worker: no three.js here.
// planForms(spec, regions, locs): once, at the end of makeSpec (spec.js), for what the plan itself must know.
export function planForms() {}
// makeForms(spec) -> null (no landform), or { raise(x, y, h, o) -> h }: asked in LandFn.macro (height.js) right after the mountains,
// before places, roads and rivers level the ground.  x, y km; h m; o: the biome's numbers there (o.rock, o.forest, o.r g b may be changed).
export function makeForms() { return null; }
